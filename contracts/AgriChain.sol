// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title AgriChain
/// @notice Digital passport for specialty coffee batches. Only a Keccak-256 hash and an IPFS CID of the
///         off-chain profile are anchored here; custody, quality gate, storage readings and recalls are
///         recorded as state transitions with events.
/// @dev Trust model (see THREAT-MODEL.md): storage readings submitted through `measure` are self-declared by
///      the current holder. `measureSigned` lets an admin-registered device key attest a reading (EIP-712).
///      The contract proves integrity of a profile (hash match), not the authenticity of its source documents.
contract AgriChain {
    // ---------------------------------------------------------------------------------------------
    // Types
    // ---------------------------------------------------------------------------------------------

    /// @notice Roles a wallet can hold. `None` is the default and also the result for disabled organizations.
    enum Role { None, Inspector, Producer, Carrier, Retailer, Admin }

    /// @notice Life-cycle of a batch. `Missing` means the id was never registered.
    enum State { Missing, Pending, Approved, Rejected, Compromised, Sold, Recalled }

    /// @notice Immutable declaration made when a batch is registered.
    /// @dev `grams` is weight in grams, `harvested` a unix time, `lat`/`lng` micro-degrees.
    struct Proof {
        uint64 grams;
        uint64 harvested;
        int32 lat;
        int32 lng;
        bytes32 document;
    }

    /// @notice Everything stored for one batch.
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

    // ---------------------------------------------------------------------------------------------
    // State variables
    // ---------------------------------------------------------------------------------------------

    /// @notice Current administrator (can be moved with `proposeAdmin` / `acceptAdmin`).
    address public administrator;

    /// @notice Address nominated by the administrator, not yet in charge.
    address public pendingAdmin;

    /// @notice First role a wallet ever received. A wallet can only ever come back to this role and organization.
    mapping(address => Role) public originalRole;

    /// @notice Organization name of a wallet.
    mapping(address => string) public organization;

    /// @notice Handover code hashes that were used once. They can never be used again.
    mapping(bytes32 => bool) public spent;

    /// @notice True once an organization name was created.
    mapping(string => bool) public knownOrg;

    /// @notice True while an organization is enabled; wallets of a disabled organization have no role.
    mapping(string => bool) public enabledOrg;

    /// @notice Storage-sensor keys registered by the administrator for `measureSigned`.
    mapping(address => bool) public device;

    /// @notice EIP-712 digests of readings already accepted (replay protection).
    mapping(bytes32 => bool) public usedReading;

    /// @notice Registered batch ids in registration order.
    string[] public ids;

    /// @notice Lowest accepted temperature, tenths of a degree Celsius (15.0 C).
    int16 public constant MIN_TEMP = 150;

    /// @notice Highest accepted temperature, tenths of a degree Celsius (25.0 C).
    int16 public constant MAX_TEMP = 250;

    /// @notice Highest accepted relative humidity, tenths of a percent (65.0 %).
    uint16 public constant MAX_RH = 650;

    /// @notice Highest accepted bean moisture, tenths of a percent (12.5 %).
    uint16 public constant MAX_BEAN = 125;

    /// @notice A device-signed reading must be at most this many seconds old.
    uint64 public constant MAX_READING_AGE = 1 hours;

    /// @notice EIP-712 type hash of a device reading.
    bytes32 public constant READING_TYPEHASH =
        keccak256("Reading(string id,int16 temp,uint16 rh,uint16 bean,uint64 signedAt)");

    /// @dev Coordinates are stored as micro-degrees: 90e6 = 90 degrees latitude, 180e6 = 180 degrees longitude.
    int32 private constant LAT_LIMIT = 90e6;
    int32 private constant LNG_LIMIT = 180e6;

    /// @dev Upper half of the secp256k1 group order; larger `s` values are rejected (signature malleability).
    uint256 private constant HALF_ORDER = 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0;

    mapping(address => Role) private assignedRole;
    mapping(string => Batch) private batches;

    // ---------------------------------------------------------------------------------------------
    // Events
    // ---------------------------------------------------------------------------------------------

    /// @notice An organization was created, enabled or disabled.
    event Organization(string org, bool enabled, address indexed actor, uint256 time);

    /// @notice A wallet received or lost a role.
    event Permission(address indexed wallet, Role assigned, string org, address actor, uint256 time);

    /// @notice A handover was started towards `recipient`.
    event Destination(string id, address indexed recipient, address indexed actor, uint256 time);

    /// @notice Audit trail entry for a batch. `temp`, `rh` and `bean` are only filled for readings.
    event History(
        string id,
        string action,
        address indexed actor,
        uint256 time,
        string note,
        int16 temp,
        uint16 rh,
        uint16 bean
    );

    /// @notice The administrator nominated a successor.
    event AdminProposed(address indexed current, address indexed proposed);

    /// @notice Administration moved to a new wallet.
    event AdminTransferred(address indexed previousAdmin, address indexed newAdmin, uint256 time);

    /// @notice A storage-sensor key was registered or removed.
    event DeviceSet(address indexed device, bool enabled, address indexed actor, uint256 time);

    /// @notice A reading was accepted because a registered device signed it.
    event DeviceReading(address indexed device, bytes32 indexed digest);

    // ---------------------------------------------------------------------------------------------
    // Errors
    // ---------------------------------------------------------------------------------------------

    /// @notice Caller is not the administrator, or the target is a protected administration object.
    error Unauthorized();

    /// @notice Caller (or recipient) does not hold the role this step needs.
    error WrongRole();

    /// @notice The batch is not in the state this step needs.
    error WrongState();

    /// @notice Caller is not the current owner of the batch.
    error NotOwner();

    /// @notice Caller is not the recipient named in the pending handover.
    error NotRecipient();

    /// @notice The handover code does not match the stored code hash.
    error CodeMismatch();

    /// @notice The batch id is already registered.
    error BatchExists();

    /// @notice The batch id is empty, too long or has characters outside A-Z, 0-9 and "-".
    error InvalidId();

    /// @notice The approved hash is not the registered metadata hash.
    error HashMismatch();

    /// @notice A required reason is empty, blank or too long.
    error InvalidReason();

    /// @notice A handover is already pending for this batch.
    error HandoverPending();

    /// @notice There is no pending handover.
    error NoHandover();

    /// @notice The organization does not exist.
    error UnknownOrg();

    /// @notice The organization already has the requested status.
    error OrgUnchanged();

    /// @notice Caller is not the nominated administrator.
    error NotPendingAdmin();

    /// @notice A field, address or organization/role pairing is invalid.
    error InvalidProfile();

    /// @notice A fresh reading is required first.
    error InspectionRequired();

    /// @notice The handover code is missing, too short or was already used.
    error InvalidCode();

    /// @notice The signer of a reading is not a registered device, or the signature is malformed.
    error InvalidSignature();

    /// @notice The signed reading is from the future or older than `MAX_READING_AGE`.
    error StaleReading();

    /// @notice This exact signed reading was already submitted.
    error ReadingReused();

    // ---------------------------------------------------------------------------------------------
    // Modifiers
    // ---------------------------------------------------------------------------------------------

    /// @dev Restricts a function to the administrator.
    modifier onlyAdmin() {
        if (msg.sender != administrator) revert Unauthorized();
        _;
    }

    /// @dev Restricts a function to wallets that currently hold `needed` (disabled organizations count as none).
    modifier onlyRole(Role needed) {
        if (role(msg.sender) != needed) revert WrongRole();
        _;
    }

    // ---------------------------------------------------------------------------------------------
    // Constructor
    // ---------------------------------------------------------------------------------------------

    /// @param p Producer wallet of "Farm 01".
    /// @param c Carrier wallet of "Transport 01".
    /// @param r Retailer wallet of "Retail 01".
    /// @param inspector Inspector wallet of "Lab".
    /// @dev The deployer becomes administrator. Use a Safe multisig, or `proposeAdmin`, for real deployments.
    constructor(address p, address c, address r, address inspector) {
        administrator = msg.sender;
        _createOrg("AgriChain");
        _createOrg("Lab");
        _createOrg("Farm 01");
        _createOrg("Transport 01");
        _createOrg("Retail 01");
        grant(msg.sender, Role.Admin, "AgriChain");
        grant(inspector, Role.Inspector, "Lab");
        grant(p, Role.Producer, "Farm 01");
        grant(c, Role.Carrier, "Transport 01");
        grant(r, Role.Retailer, "Retail 01");
    }

    // ---------------------------------------------------------------------------------------------
    // External: administration
    // ---------------------------------------------------------------------------------------------

    /// @notice Create an organization (enabled).
    /// @param org Name, 1 to 120 bytes, no leading or trailing control/space characters, unique.
    function createOrg(string calldata org) external onlyAdmin {
        _createOrg(org);
    }

    /// @notice Enable or disable an organization. Disabled organizations lose all roles until re-enabled.
    /// @param org Existing organization other than "AgriChain".
    /// @param enabled New status; must differ from the current one.
    function setOrg(string calldata org, bool enabled) external onlyAdmin {
        if (keccak256(bytes(org)) == keccak256("AgriChain")) revert Unauthorized();
        if (!knownOrg[org]) revert UnknownOrg();
        if (enabledOrg[org] == enabled) revert OrgUnchanged();
        enabledOrg[org] = enabled;
        emit Organization(org, enabled, msg.sender, block.timestamp);
    }

    /// @notice Give a wallet a role in an enabled organization.
    /// @param who Wallet without an active role. If it held a role before it can only get the same one back.
    /// @param value Any role except Admin.
    /// @param org Enabled organization other than "AgriChain".
    function assign(address who, Role value, string calldata org) external onlyAdmin {
        if (value == Role.Admin || keccak256(bytes(org)) == keccak256("AgriChain")) revert Unauthorized();
        grant(who, value, org);
    }

    /// @notice Remove the active role of a wallet. The administrator cannot be revoked.
    /// @param who Wallet that currently has an assigned role.
    function revoke(address who) external onlyAdmin {
        if (who == administrator || assignedRole[who] == Role.None) revert Unauthorized();
        delete assignedRole[who];
        emit Permission(who, Role.None, organization[who], msg.sender, block.timestamp);
    }

    /// @notice First step of an administrator change. Calling again replaces the nominee.
    /// @param next Wallet that has never held a role.
    function proposeAdmin(address next) external onlyAdmin {
        if (next == address(0) || next == administrator || assignedRole[next] != Role.None || originalRole[next] != Role.None) {
            revert InvalidProfile();
        }
        pendingAdmin = next;
        emit AdminProposed(msg.sender, next);
    }

    /// @notice Withdraw a nomination that was not accepted yet.
    function cancelAdminProposal() external onlyAdmin {
        delete pendingAdmin;
        emit AdminProposed(msg.sender, address(0));
    }

    /// @notice Second step: the nominee takes over administration. The previous admin loses the Admin role for good.
    function acceptAdmin() external {
        if (msg.sender == address(0) || msg.sender != pendingAdmin) revert NotPendingAdmin();
        if (assignedRole[msg.sender] != Role.None || originalRole[msg.sender] != Role.None) revert InvalidProfile();
        address previous = administrator;
        delete assignedRole[previous];
        emit Permission(previous, Role.None, "AgriChain", msg.sender, block.timestamp);
        administrator = msg.sender;
        delete pendingAdmin;
        grant(msg.sender, Role.Admin, "AgriChain");
        emit AdminTransferred(previous, msg.sender, block.timestamp);
    }

    /// @notice Register or remove a storage-sensor key used by `measureSigned`.
    /// @param key Public address of the device key.
    /// @param enabled True to register, false to remove.
    function setDevice(address key, bool enabled) external onlyAdmin {
        if (key == address(0) || device[key] == enabled) revert InvalidProfile();
        device[key] = enabled;
        emit DeviceSet(key, enabled, msg.sender, block.timestamp);
    }

    // ---------------------------------------------------------------------------------------------
    // External: batch life-cycle
    // ---------------------------------------------------------------------------------------------

    /// @notice Register a new batch. Only the hash and CID of the off-chain profile are stored.
    /// @param id Batch id: 1 to 32 characters from A-Z, 0-9 and "-".
    /// @param digest Keccak-256 of the profile JSON; must not be zero.
    /// @param cid IPFS CID of the profile, 20 to 100 bytes.
    /// @param info Declared weight, harvest time, coordinates and document hash.
    function register(string calldata id, bytes32 digest, string calldata cid, Proof calldata info)
        external
        onlyRole(Role.Producer)
    {
        if (batches[id].state != State.Missing) revert BatchExists();
        if (
            info.grams == 0
                || info.harvested == 0
                || info.harvested > block.timestamp
                || info.lat < -LAT_LIMIT
                || info.lat > LAT_LIMIT
                || info.lng < -LNG_LIMIT
                || info.lng > LNG_LIMIT
                || info.document == 0
                || digest == 0
                || bytes(cid).length < 20
                || bytes(cid).length > 100
        ) revert InvalidProfile();
        if (!validId(id)) revert InvalidId();
        batches[id] = Batch(msg.sender, msg.sender, address(0), 0, digest, cid, State.Pending, false, info);
        ids.push(id);
        log(id, "register", cid);
    }

    /// @notice Inspector accepts a batch whose off-chain profile still hashes to the registered value.
    /// @param id Batch id in state Pending.
    /// @param checked Hash the inspector computed from the profile; must equal the registered hash.
    function approveQuality(string calldata id, bytes32 checked) external onlyRole(Role.Inspector) {
        Batch storage b = batches[id];
        if (b.state != State.Pending) revert WrongState();
        if (checked != b.metadataHash) revert HashMismatch();
        b.state = State.Approved;
        log(id, "approveQuality", "");
    }

    /// @notice Inspector rejects a pending batch.
    /// @param id Batch id in state Pending.
    /// @param reason Non-blank text of at most 800 bytes.
    function rejectQuality(string calldata id, string calldata reason) external onlyRole(Role.Inspector) {
        Batch storage b = batches[id];
        if (b.state != State.Pending) revert WrongState();
        if (!validReason(reason)) revert InvalidReason();
        b.state = State.Rejected;
        log(id, "rejectQuality", reason);
    }

    /// @notice Owner starts a two-step handover. Producer hands to a Carrier, Carrier to a Retailer.
    /// @param id Approved batch owned by the caller, with no pending handover.
    /// @param to Recipient wallet with the matching role.
    /// @param secret Keccak-256 of a code (at least 6 characters) that the owner gives to the recipient off-chain.
    function initiateHandover(string calldata id, address to, bytes32 secret) external {
        Batch storage b = batches[id];
        if (b.state != State.Approved) revert WrongState();
        if (b.owner != msg.sender) revert NotOwner();
        if (b.recipient != address(0)) revert HandoverPending();
        if (secret == 0) revert InvalidCode();
        Role from = role(msg.sender);
        if (!isLeg(from, role(to))) revert WrongRole();
        if (from == Role.Carrier && !b.measured) revert InspectionRequired();
        if (spent[secret]) revert InvalidCode();
        spent[secret] = true;
        emit Destination(id, to, msg.sender, block.timestamp);
        b.recipient = to;
        b.codeHash = secret;
        log(id, "initiateHandover", "");
    }

    /// @notice Recipient completes the handover with the code. Roles of both sides are checked again now.
    /// @param id Approved batch with a pending handover to the caller.
    /// @param code Plain code whose hash was given to `initiateHandover`; at least 6 characters.
    function confirmHandover(string calldata id, string calldata code) external {
        Batch storage b = batches[id];
        if (b.state != State.Approved) revert WrongState();
        if (b.recipient != msg.sender) revert NotRecipient();
        if (keccak256(bytes(code)) != b.codeHash) revert CodeMismatch();
        if (!isLeg(role(b.owner), role(msg.sender))) revert WrongRole();
        if (bytes(code).length < 6) revert InvalidCode();
        b.measured = false;
        b.owner = msg.sender;
        clear(b);
        log(id, "confirmHandover", "");
    }

    /// @notice Owner withdraws a pending handover. The used code stays spent.
    /// @param id Batch with a pending handover owned by the caller.
    function cancelHandover(string calldata id) external {
        Batch storage b = batches[id];
        if (b.owner != msg.sender) revert NotOwner();
        if (b.recipient == address(0)) revert NoHandover();
        if (role(msg.sender) == Role.None) revert WrongRole();
        clear(b);
        log(id, "cancelHandover", "");
    }

    /// @notice Holder (Carrier or Retailer) records a self-declared storage reading.
    /// @param id Approved batch owned by the caller.
    /// @param t Temperature in tenths of a degree, -100.0 to 100.0.
    /// @param h Relative humidity in tenths of a percent, 0 to 100.0.
    /// @param m Bean moisture in tenths of a percent, 0 to 100.0.
    /// @dev A reading outside the safe range locks the batch as Compromised.
    function measure(string calldata id, int16 t, uint16 h, uint16 m) external {
        _measure(id, t, h, m, "");
    }

    /// @notice Like `measure`, but the reading is signed by a registered device (EIP-712), so the holder cannot invent it.
    /// @param id Approved batch owned by the caller.
    /// @param t Temperature in tenths of a degree.
    /// @param h Relative humidity in tenths of a percent.
    /// @param m Bean moisture in tenths of a percent.
    /// @param signedAt Unix time the device signed; at most `MAX_READING_AGE` old and not in the future.
    /// @param signature 65-byte signature r, s, v of `readingDigest(id, t, h, m, signedAt)`.
    function measureSigned(
        string calldata id,
        int16 t,
        uint16 h,
        uint16 m,
        uint64 signedAt,
        bytes calldata signature
    ) external {
        if (signedAt > block.timestamp || block.timestamp - signedAt > MAX_READING_AGE) revert StaleReading();
        bytes32 digest = readingDigest(id, t, h, m, signedAt);
        address signer = recover(digest, signature);
        if (!device[signer]) revert InvalidSignature();
        if (usedReading[digest]) revert ReadingReused();
        usedReading[digest] = true;
        emit DeviceReading(signer, digest);
        _measure(id, t, h, m, "device-signed");
    }

    /// @notice Retailer sells a batch it holds and has measured.
    /// @param id Approved batch owned by the caller.
    function sell(string calldata id) external {
        Batch storage b = batches[id];
        if (b.state != State.Approved) revert WrongState();
        if (b.owner != msg.sender) revert NotOwner();
        if (role(msg.sender) != Role.Retailer) revert WrongRole();
        if (!b.measured || b.recipient != address(0)) revert InspectionRequired();
        b.state = State.Sold;
        log(id, "sell", "");
    }

    /// @notice Recall a batch in any state except Missing or Recalled. Recalled is final.
    /// @param id Registered batch.
    /// @param reason Non-blank text of at most 800 bytes.
    /// @dev Allowed for any Inspector, or the Producer that registered the batch.
    function recallBatch(string calldata id, string calldata reason) external {
        Batch storage b = batches[id];
        if (b.state == State.Missing || b.state == State.Recalled) revert WrongState();
        bool ownProducer = msg.sender == b.producer && role(msg.sender) == Role.Producer;
        if (!ownProducer && role(msg.sender) != Role.Inspector) revert WrongRole();
        if (!validReason(reason)) revert InvalidReason();
        b.state = State.Recalled;
        clear(b);
        log(id, "recallBatch", reason);
    }

    // ---------------------------------------------------------------------------------------------
    // Public: views
    // ---------------------------------------------------------------------------------------------

    /// @notice Active role of a wallet; None if unassigned or its organization is disabled.
    function role(address wallet) public view returns (Role) {
        return enabledOrg[organization[wallet]] ? assignedRole[wallet] : Role.None;
    }

    /// @notice Full record of a batch (state Missing if unknown).
    function get(string calldata id) external view returns (Batch memory) {
        return batches[id];
    }

    /// @notice Number of registered batches.
    function batchCount() external view returns (uint256) {
        return ids.length;
    }

    /// @notice Batch id at a position in registration order.
    /// @param index Position, below `batchCount()`.
    function idAt(uint256 index) external view returns (string memory) {
        return ids[index];
    }

    /// @notice A page of batch ids in registration order.
    /// @param offset First position.
    /// @param limit Maximum number of ids to return.
    function list(uint256 offset, uint256 limit) external view returns (string[] memory page) {
        uint256 total = ids.length;
        if (offset >= total) return new string[](0);
        uint256 end = offset + limit > total ? total : offset + limit;
        page = new string[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            page[i - offset] = ids[i];
        }
    }

    /// @notice EIP-712 digest a device must sign for `measureSigned`.
    /// @dev Domain: name "AgriChain", version "1", this chain id, this contract address.
    function readingDigest(string calldata id, int16 t, uint16 h, uint16 m, uint64 signedAt)
        public
        view
        returns (bytes32)
    {
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("AgriChain"),
                keccak256("1"),
                block.chainid,
                address(this)
            )
        );
        bytes32 structHash = keccak256(abi.encode(READING_TYPEHASH, keccak256(bytes(id)), t, h, m, signedAt));
        return keccak256(abi.encodePacked("\x19\x01", domain, structHash));
    }

    // ---------------------------------------------------------------------------------------------
    // Private
    // ---------------------------------------------------------------------------------------------

    function _createOrg(string memory org) private {
        bytes memory name = bytes(org);
        if (name.length == 0 || name.length > 120 || knownOrg[org]) revert InvalidProfile();
        if (uint8(name[0]) <= 32 || uint8(name[name.length - 1]) <= 32) revert InvalidProfile();
        knownOrg[org] = true;
        enabledOrg[org] = true;
        emit Organization(org, true, msg.sender, block.timestamp);
    }

    function grant(address who, Role value, string memory org) private {
        if (
            !enabledOrg[org]
                || who == address(0)
                || assignedRole[who] != Role.None
                || value == Role.None
                || bytes(org).length == 0
                || bytes(org).length > 120
        ) revert InvalidProfile();
        if (
            originalRole[who] != Role.None
                && (originalRole[who] != value || keccak256(bytes(organization[who])) != keccak256(bytes(org)))
        ) revert InvalidProfile();
        originalRole[who] = value;
        organization[who] = org;
        assignedRole[who] = value;
        emit Permission(who, value, org, msg.sender, block.timestamp);
    }

    function _measure(string calldata id, int16 t, uint16 h, uint16 m, string memory note) private {
        Batch storage b = batches[id];
        if (b.state != State.Approved) revert WrongState();
        if (b.owner != msg.sender) revert NotOwner();
        Role holder = role(msg.sender);
        if (holder != Role.Carrier && holder != Role.Retailer) revert WrongRole();
        if (h > 1000 || m > 1000 || t < -1000 || t > 1000) revert InvalidProfile();
        b.measured = true;
        if (t < MIN_TEMP || t > MAX_TEMP || h > MAX_RH || m > MAX_BEAN) {
            b.state = State.Compromised;
            clear(b);
        }
        emit History(id, "measure", msg.sender, block.timestamp, note, t, h, m);
    }

    function log(string memory id, string memory action, string memory note) private {
        emit History(id, action, msg.sender, block.timestamp, note, 0, 0, 0);
    }

    function clear(Batch storage b) private {
        delete b.recipient;
        delete b.codeHash;
    }

    function validId(string calldata id) private pure returns (bool) {
        bytes calldata s = bytes(id);
        if (s.length == 0 || s.length > 32) return false;
        for (uint256 i; i < s.length; i++) {
            bytes1 a = s[i];
            if (!((a >= "A" && a <= "Z") || (a >= "0" && a <= "9") || a == "-")) return false;
        }
        return true;
    }

    function validReason(string calldata reason) private pure returns (bool) {
        bytes calldata v = bytes(reason);
        if (v.length > 800) return false;
        for (uint256 i; i < v.length; i++) {
            if (uint8(v[i]) > 32) return true;
        }
        return false;
    }

    /// @dev A custody leg is valid only as Producer to Carrier or Carrier to Retailer.
    function isLeg(Role from, Role to) private pure returns (bool) {
        return (from == Role.Producer && to == Role.Carrier) || (from == Role.Carrier && to == Role.Retailer);
    }

    /// @dev Strict ECDSA recovery: 65 bytes, low-s, v of 27 or 28. Returns address(0) on any failure.
    function recover(bytes32 digest, bytes calldata sig) private pure returns (address) {
        if (sig.length != 65) return address(0);
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        uint8 v = uint8(sig[64]);
        if (uint256(s) > HALF_ORDER || (v != 27 && v != 28)) return address(0);
        return ecrecover(digest, v, r, s);
    }
}
