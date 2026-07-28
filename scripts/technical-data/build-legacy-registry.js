'use strict';
const fs=require('fs'),path=require('path');
const root=path.resolve(__dirname,'../..'),profile=path.join(root,'profiles','miami-trailer');
const equipment=JSON.parse(fs.readFileSync(path.join(profile,'catalog','equipment.json'),'utf8')).items;
const trailers=JSON.parse(fs.readFileSync(path.join(profile,'catalog','trailers.json'),'utf8')).items;
const source={sourceId:'source-miami-legacy-catalog',sourceType:'legacy-existing-data',title:'Existing Miami profile catalog',manufacturer:null,model:null,documentVersion:'1.0.0',publishedAt:null,receivedAt:'2026-07-28',fileReference:'catalog/equipment.json and catalog/trailers.json',pageReference:null,notes:'Values are preserved exactly and remain unverified.'};
const equipmentRecord=item=>({
  schemaVersion:1,recordId:`technical-equipment-${item.id}-v1`,profileId:'miami-trailer',entityType:'equipment',entityId:item.id,technicalDataVersion:'1.0.0',status:'incomplete',
  dimensions:{width:item.dimensions?.widthIn??null,depth:item.dimensions?.depthIn??null,height:item.dimensions?.heightIn??null,unit:'in'},weight:{value:null,unit:'lb'},
  electrical:{required:item.requiresElectricity??null,voltage:null,phase:null,frequencyHz:null,watts:null,amps:null,dedicatedCircuit:null,plugType:null},
  gas:{required:item.requiresGas??null,fuelTypes:[],inputBtuPerHour:null,manifoldPressure:null},
  ventilation:{underHoodRequired:item.requiresVentilation??null,hoodType:null,minimumHoodLength:null,clearanceFront:null,clearanceRear:null,clearanceSides:null},
  plumbing:{waterRequired:null,drainRequired:null,waterConnection:null,drainConnection:null},operational:{heatProducing:null,openFlame:null,greaseProducing:null},
  provenance:{sourceId:source.sourceId},verification:{status:'unverified',verifiedBy:null,verifiedAt:null,verificationMethod:null,rejectionReason:null,supersededBy:null,reviewNotes:'Legacy values are not verified.'}
});
const trailerRecord=item=>({
  schemaVersion:1,recordId:`technical-trailer-${item.id}-v1`,profileId:'miami-trailer',entityType:'trailer',entityId:item.id,technicalDataVersion:'1.0.0',status:'incomplete',
  dimensions:{exteriorLength:item.lengthFt??null,exteriorWidth:item.widthFt??null,unit:'ft',usableInteriorLength:null,usableInteriorWidth:null,usableInteriorHeight:null},
  weight:{curbWeight:null,gvwr:null,payload:null,axleCount:null,axleRating:null,floorLoadLimit:null,unit:'lb'},
  electrical:{service:null,panelCount:null,maximumKnownAmperage:null,voltage:null,phase:null,generatorCompatibility:null},
  gas:{capacity:null,unit:null},ventilation:{compatiblePackageIds:[]},plumbing:{freshWaterCapacity:null,greyWaterCapacity:null,unit:'gal'},
  constraints:{roofEquipment:[],serviceWindows:[],usableLayoutZones:[]},ratingType:'unknown',
  provenance:{sourceId:source.sourceId},verification:{status:'unverified',verifiedBy:null,verifiedAt:null,verificationMethod:null,rejectionReason:null,supersededBy:null,reviewNotes:'Legacy exterior dimensions are not verified.'}
});
const records=[...equipment.map(equipmentRecord),...trailers.map(trailerRecord)];
const index={schemaVersion:1,profileId:'miami-trailer',dataVersion:'1.0.0',lastImport:null,records,sources:[source],packageIds:[],snapshots:[]};
const dir=path.join(profile,'technical-data'),write=(name,value)=>fs.writeFileSync(path.join(dir,name),JSON.stringify(value,null,2)+'\n','utf8');
write('registry-index.json',index);write('equipment/legacy-equipment-records.json',{schemaVersion:1,profileId:'miami-trailer',records:equipment.map(equipmentRecord)});
write('trailers/legacy-trailer-records.json',{schemaVersion:1,profileId:'miami-trailer',records:trailers.map(trailerRecord)});
write('packages/technical-packages.json',{schemaVersion:1,profileId:'miami-trailer',records:[],technicalDataStatus:'incomplete'});
console.log(`Legacy inventory written: ${equipment.length} equipment, ${trailers.length} trailers, 0 packages; no values verified.`);
