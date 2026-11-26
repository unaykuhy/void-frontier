// Explicit, frozen presentation states. They never advance physics or award survey progress.
// A preview debrief is labeled as such and cannot become a completed mission or saved record.
export function stageShot(name, flight, mission) {
  if(name!=='play'&&name!=='end') return {mode:'briefing',time:0,preview:true};
  Object.assign(flight,{x:145,y:400,z:-3460,yaw:-.06,bank:-.13,pitch:.025,speed:108,
    throttle:.78,gear:false,flaps:false,grounded:false,airborne:true,agl:850});
  Object.assign(mission,{phase:'survey',inside:true,altitudeOK:true,speedOK:true,storm:.48,
    distance:1250,bearing:96,instruction:'Meridian Trench · survey envelope preview'});
  return {mode:name==='end'?'debrief':'playing',time:44,preview:true};
}
