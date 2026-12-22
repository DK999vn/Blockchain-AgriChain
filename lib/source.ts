// Picks the data source at build time. NEXT_PUBLIC_AGRI_MODE=demo builds a bundle without ethers or deployment.json.
import type {Web} from './web'
export async function createSource(w:any):Promise<Web>{
 if(process.env.NEXT_PUBLIC_AGRI_MODE==='demo'){
  return (await import('./demo')).createDemo()
 }else{
  const m=await import('./web3')
  m.listenWallet(w)
  return m.createWeb(w)
 }
}
