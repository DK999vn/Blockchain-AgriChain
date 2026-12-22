require('@nomicfoundation/hardhat-ethers')
if(process.env.COVERAGE)require('solidity-coverage')
const {subtask}=require('hardhat/config')
const {TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD}=require('hardhat/builtin-tasks/task-names')
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(async({solcVersion},_,runSuper)=>{
 if(solcVersion!=='0.8.24')return runSuper()
 return {compilerPath:require.resolve('solc/soljson.js'),isSolcJs:true,version:solcVersion,longVersion:require('solc').version()}
})
module.exports={solidity:{version:'0.8.24',settings:{optimizer:{enabled:true,runs:200}}},networks:{hardhat:{initialDate:process.env.AGRI_INITIAL_DATE||undefined,...(process.env.AGRI_CHAIN_ID?{chainId:Number(process.env.AGRI_CHAIN_ID)}:{})},sepolia:{url:process.env.RPC_URL||'http://127.0.0.1:8545',accounts:process.env.DEPLOY_KEY?[process.env.DEPLOY_KEY]:[]}}}
