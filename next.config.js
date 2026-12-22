// Security headers for every response. CSP keeps 'unsafe-inline' for scripts/styles because Next.js emits inline bootstrap scripts.
const csp=[
 "default-src 'self'",
 "script-src 'self' 'unsafe-inline'",
 "style-src 'self' 'unsafe-inline'",
 "img-src 'self' data: blob:",
 "media-src 'self' blob:",
 "connect-src 'self' https://api.pinata.cloud",
 "object-src 'none'",
 "base-uri 'self'",
 "form-action 'self'",
 "frame-ancestors 'none'"
].join('; ')
module.exports={
 poweredByHeader:false,
 async headers(){
  return [{source:'/(.*)',headers:[
   {key:'Content-Security-Policy',value:csp},
   {key:'X-Content-Type-Options',value:'nosniff'},
   {key:'X-Frame-Options',value:'DENY'},
   {key:'Referrer-Policy',value:'no-referrer'},
   {key:'Permissions-Policy',value:'camera=(self), microphone=(), geolocation=()'}
  ]}]
 }
}
