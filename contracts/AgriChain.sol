// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

contract AgriChain {
    enum Role { None, Inspector, Producer, Carrier, Retailer, Admin }
    enum State { Missing, Pending, Approved, Rejected, Compromised, Sold, Recalled }
    mapping(address => Role) private assignedRole;
    mapping(string => bool) public knownOrg;
    mapping(string => bool) public enabledOrg;
    event Organization(string org,bool enabled,address indexed actor,uint256 time);
    function role(address wallet) public view returns(Role) {
        return enabledOrg[organization[wallet]] ? assignedRole[wallet] : Role.None;
    }
    function createOrg(string memory org) public {
        if(msg.sender!=administrator) revert Unauthorized();
        bytes memory name=bytes(org);
        if(name.length==0||name.length>120||knownOrg[org]) revert InvalidProfile();
        if(uint8(name[0])<=32||uint8(name[name.length-1])<=32) revert InvalidProfile();
        knownOrg[org]=true;
        enabledOrg[org]=true;
        emit Organization(org,true,msg.sender,block.timestamp);
    }
    function setOrg(string calldata org,bool enabled) external {
        if(msg.sender!=administrator || keccak256(bytes(org))==keccak256("AgriChain")) revert Unauthorized();
        if(!knownOrg[org]||enabledOrg[org]==enabled) revert InvalidTransition();
        enabledOrg[org]=enabled;
        emit Organization(org,enabled,msg.sender,block.timestamp);
    }
    address public immutable administrator;
    mapping(address=>Role) public originalRole;
    mapping(address=>string) public organization;
    mapping(bytes32=>bool) public spent;
    error Unauthorized();
    error InvalidProfile();
    error InvalidTransition();
    error InspectionRequired();
    error InvalidCode();
    event Permission(address indexed wallet,Role assigned,string org,address actor,uint256 time);
    event Destination(string id,address indexed recipient,address indexed actor,uint256 time);
    struct Proof { uint64 grams; uint64 harvested; int32 lat; int32 lng; bytes32 document; }
    struct Batch {
        address producer;
        address owner;
        address recipient;
        bytes32 codeHash;
        bytes32 metadataHash;
        string cid;
        State state;
        bool measured;
        Proof proof;
    }
    mapping(string => Batch) private batches;
    string[] public ids;
    int16 public constant MIN_TEMP = 150;
    int16 public constant MAX_TEMP = 250;
    uint16 public constant MAX_RH = 650;
    uint16 public constant MAX_BEAN = 125;
    // Coordinates are stored as micro-degrees: 90e6 = 90 degrees latitude, 180e6 = 180 degrees longitude.
    int32 private constant LAT_LIMIT = 90e6;
    int32 private constant LNG_LIMIT = 180e6;
    event History(string id, string action, address indexed actor, uint256 time, string note, int16 temp, uint16 rh, uint16 bean);

    constructor(address p,address c,address r,address inspector) {
        administrator=msg.sender;
        createOrg("AgriChain");
        createOrg("Lab");
        createOrg("Farm 01");
        createOrg("Transport 01");
        createOrg("Retail 01");
        grant(msg.sender,Role.Admin,"AgriChain");
        grant(inspector,Role.Inspector,"Lab");
        grant(p,Role.Producer,"Farm 01");
        grant(c,Role.Carrier,"Transport 01");
        grant(r,Role.Retailer,"Retail 01");
    }
    function grant(address who,Role value,string memory org) private {
        if(!enabledOrg[org]||who==address(0)||assignedRole[who]!=Role.None||value==Role.None||bytes(org).length==0||bytes(org).length>120) revert InvalidProfile();
        if(originalRole[who]!=Role.None && (originalRole[who]!=value || keccak256(bytes(organization[who]))!=keccak256(bytes(org)))) revert InvalidProfile();
        originalRole[who]=value;
        organization[who]=org;
        assignedRole[who]=value;
        emit Permission(who,value,org,msg.sender,block.timestamp);
    }
    function assign(address who,Role value,string calldata org) external {
        if(msg.sender!=administrator||value==Role.Admin||keccak256(bytes(org))==keccak256("AgriChain")) revert Unauthorized();
        grant(who,value,org);
    }
    function revoke(address who) external {
        if(msg.sender!=administrator||who==administrator||assignedRole[who]==Role.None) revert Unauthorized();
        delete assignedRole[who];
        emit Permission(who,Role.None,organization[who],msg.sender,block.timestamp);
    }
    function get(string calldata id) external view returns(Batch memory){return batches[id];}
    function log(string memory id,string memory action,string memory note) private {
        emit History(id,action,msg.sender,block.timestamp,note,0,0,0);
    }
    function register(string calldata id,bytes32 digest,string calldata cid,Proof calldata info) external {
        if(info.grams==0||info.harvested==0||info.harvested>block.timestamp||info.lat < -LAT_LIMIT||info.lat>LAT_LIMIT||info.lng < -LNG_LIMIT||info.lng>LNG_LIMIT||info.document==0||bytes(cid).length<20||bytes(cid).length>100) revert InvalidProfile();
        if(!(role(msg.sender)==Role.Producer && batches[id].state==State.Missing)) revert InvalidTransition();
        bytes memory s=bytes(id);
        if(!(s.length>0 && s.length<=32 && digest!=0 && bytes(cid).length>0)) revert InvalidTransition();
        for(uint i;i<s.length;i++){
            bytes1 a=s[i];
            if(!((a>="A" && a<="Z") || (a>="0" && a<="9") || a=="-")) revert InvalidTransition();
        }
        batches[id]=Batch(msg.sender,msg.sender,address(0),0,digest,cid,State.Pending,false,info);
        ids.push(id);
        log(id,"register",cid);
    }
    function approveQuality(string calldata id,bytes32 checked) external {
        Batch storage b=batches[id];
        if(!(role(msg.sender)==Role.Inspector && b.state==State.Pending && checked==b.metadataHash)) revert InvalidTransition();
        b.state=State.Approved;
        log(id,"approveQuality","");
    }
    function validReason(string calldata reason) private pure returns(bool){
        bytes calldata v=bytes(reason);
        if(v.length>800)return false;
        for(uint i;i<v.length;i++) if(uint8(v[i])>32)return true;
        return false;
    }
    function rejectQuality(string calldata id,string calldata reason) external {
        Batch storage b=batches[id];
        if(!(role(msg.sender)==Role.Inspector && b.state==State.Pending && validReason(reason))) revert InvalidTransition();
        b.state=State.Rejected;
        log(id,"rejectQuality",reason);
    }
    function initiateHandover(string calldata id,address to,bytes32 secret) external {
        Batch storage b=batches[id];
        if(!(b.state==State.Approved && b.owner==msg.sender && b.recipient==address(0) && secret!=0)) revert InvalidTransition();
        if(!((role(msg.sender)==Role.Producer && role(to)==Role.Carrier) ||
                (role(msg.sender)==Role.Carrier && role(to)==Role.Retailer))) revert Unauthorized();
        if(role(msg.sender)==Role.Carrier&&!b.measured) revert InspectionRequired();
        if(spent[secret]) revert InvalidCode();
        spent[secret]=true;
        emit Destination(id,to,msg.sender,block.timestamp);
        b.recipient=to;
        b.codeHash=secret;
        log(id,"initiateHandover","");
    }
    function clear(Batch storage b) private {delete b.recipient;delete b.codeHash;}
    function confirmHandover(string calldata id,string calldata code) external {
        Batch storage b=batches[id];
        if(!(b.state==State.Approved && b.recipient==msg.sender && keccak256(bytes(code))==b.codeHash)) revert InvalidTransition();
        if(role(msg.sender)==Role.None||role(b.owner)==Role.None||bytes(code).length<6) revert InvalidCode();
        b.measured=false;
        b.owner=msg.sender;
        clear(b);
        log(id,"confirmHandover","");
    }
    function cancelHandover(string calldata id) external {
        Batch storage b=batches[id];
        if(!(role(msg.sender)!=Role.None && b.owner==msg.sender && b.recipient!=address(0))) revert InvalidTransition();
        clear(b);
        log(id,"cancelHandover","");
    }
    function measure(string calldata id,int16 t,uint16 h,uint16 m) external {
        Batch storage b=batches[id];
        if(!(b.state==State.Approved && b.owner==msg.sender && (role(msg.sender)==Role.Carrier || role(msg.sender)==Role.Retailer))) revert InvalidTransition();
        if(h>1000||m>1000||t < -1000||t>1000) revert InvalidProfile();
        b.measured=true;
        if(t<MIN_TEMP || t>MAX_TEMP || h>MAX_RH || m>MAX_BEAN){
            b.state=State.Compromised;
            clear(b);
        }
        emit History(id,"measure",msg.sender,block.timestamp,"",t,h,m);
    }
    function sell(string calldata id) external {
        Batch storage b=batches[id];
        if(!(b.state==State.Approved && b.owner==msg.sender && role(msg.sender)==Role.Retailer)) revert InvalidTransition();
        if(!b.measured||b.recipient!=address(0)) revert InspectionRequired();
        b.state=State.Sold;
        log(id,"sell","");
    }
    function recallBatch(string calldata id,string calldata reason) external {
        Batch storage b=batches[id];
        if(!(b.state!=State.Missing && b.state!=State.Recalled && validReason(reason))) revert InvalidTransition();
        if(!((msg.sender==b.producer && role(msg.sender)==Role.Producer) || role(msg.sender)==Role.Inspector)) revert InvalidTransition();
        b.state=State.Recalled;
        clear(b);
        log(id,"recallBatch",reason);
    }
}
