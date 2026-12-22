import {FlatCompat} from '@eslint/eslintrc'
const compat=new FlatCompat({baseDirectory:import.meta.dirname})
export default [
 {ignores:['.next/**','demo-ui/**','node_modules/**','artifacts/**','cache/**','coverage/**','.run/**','.runtime/**','typechain-types/**']},
 ...compat.extends('next/core-web-vitals','next/typescript'),
 {rules:{
  // ethers/MetaMask and the demo/web3 adapters exchange untyped JSON; typing it all is out of scope
  '@typescript-eslint/no-explicit-any':'off',
  // the app is one catch-all page that reads location (a static export for Demo Mode needs full page loads), so plain links are intended
  '@next/next/no-html-link-for-pages':'off'
 }}
]
