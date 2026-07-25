'use strict';
const fs=require('fs');const path=require('path');const root=path.resolve(__dirname,'..');
for(const target of [path.join(root,'generated'),path.join(root,'www','generated','runtime-profile.js')]) fs.rmSync(target,{recursive:true,force:true});
console.log('Generated profile artifacts removed.');
