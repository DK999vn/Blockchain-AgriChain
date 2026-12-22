// The data/wallet source the UI talks to. Two implementations: lib/web3.ts (MetaMask + chain) and lib/demo.ts (local demo API).
export type Sent={hash:string;block:number;gas:string}
export type Web={
 kind:'web3'|'demo'
 chain:number;address:string;origin:string;network:string
 digest:(m:unknown)=>string|Promise<string>
 connect:()=>Promise<any>
 restore:()=>Promise<any>
 disconnect:()=>Promise<void>
 send:(d:any)=>Promise<Sent>
}
