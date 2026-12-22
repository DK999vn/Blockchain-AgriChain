import config from '../../deployment.json'
export const dynamic='force-dynamic'
export function GET(){
 return Response.json({address:config.address,chain:config.chain,app:true},{headers:{'Cache-Control':'no-store'}})
}
