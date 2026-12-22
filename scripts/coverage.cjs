// `COVERAGE=1 hardhat coverage` without shell-specific syntax, so npm run coverage works on Windows too.
const {spawnSync}=require('node:child_process')
process.exit(spawnSync(process.execPath,[require.resolve('hardhat/internal/cli/cli.js'),'coverage'],{stdio:'inherit',env:{...process.env,COVERAGE:'1'}}).status??1)
