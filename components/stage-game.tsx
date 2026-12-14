"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";

export type StopInfo = { key: string; title: string; x: number; y: number };
type Props = {
  stage: number; paused: boolean; zh: boolean;
  catImg: string; stops: StopInfo[]; onArrive: () => void;
};
type Point = readonly [number, number];
type Phase = "ready" | "walking" | "arrived";
type Trail = { point: Point; id: number };

// The icon is centered on the clearing. The cat's footfall is calculated
// from the rendered icon bounds and its own sprite height, leaving a tiny gap.
const landmarks: Point[] = [[27,83],[70,65],[25,52],[72,39],[28,23.5],[71,10.4]];
const stickerRatios=[465/474,469/430,1335/1065,500/433,611/640,640/443];
type SceneSize={width:number;height:number};
function landingPoints({width,height}:SceneSize):Point[] {
  return landmarks.map(([x,y],i)=>{
    const stickerHeight=Math.min(width*.29/stickerRatios[i],95);
    const catHeight=width*.15;
    const gap=i===5?8:5;
    return [x+(i%2===0?5:-5),Math.min(99.4,y+(stickerHeight/2+catHeight*.95+gap)*100/height)];
  });
}
function buildLegs(landings:Point[]):Point[][] {
  return [
    [[44,97.5],[40,95.6],landings[0]],
    [landings[0],[43,87],[44,80],[44,76],[51,74],landings[1]],
    [landings[1],[57,74],[52,69],[46,65],[38,64.5],landings[2]],
    [landings[2],[39,61],[44,56],[51,52],[62,51.5],landings[3]],
    [landings[3],[59,49],[53,44],[47,39],[40,36],landings[4]],
    [landings[4],[44,29.5],[46,25],[51,23.5],[59,22],landings[5]],
  ];
}
const reactions=["maple","tea","sushi","croissant","sunshine","reunion"] as const;

// Sample a continuous Catmull-Rom curve, then walk it at a consistent physical speed.
function smoothRoute(points: Point[]): Point[] {
  const result: Point[] = [points[0]];
  for(let i=0;i<points.length-1;i++){
    const a=points[Math.max(0,i-1)], b=points[i], c=points[i+1], d=points[Math.min(points.length-1,i+2)];
    for(let j=1;j<=16;j++){
      const t=j/16, tt=t*t, ttt=tt*t;
      const v=(k:0|1)=>.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*tt+(-a[k]+3*b[k]-3*c[k]+d[k])*ttt);
      result.push([v(0),v(1)]);
    }
  }
  return result;
}

function routeLength(points: Point[]) {
  return points.slice(1).map((point,i) => Math.hypot((point[0]-points[i][0])*.57,point[1]-points[i][1]));
}
function pointAt(points: Point[], lengths:number[], distance:number): Point {
  for (let i=0;i<lengths.length;i++) {
    if(distance<=lengths[i]) {
      const f=lengths[i]?distance/lengths[i]:0;
      return [points[i][0]+(points[i+1][0]-points[i][0])*f,points[i][1]+(points[i+1][1]-points[i][1])*f];
    }
    distance-=lengths[i];
  }
  return points[points.length-1];
}

// Little world animations are anchored to the illustration, not to the screen or the cat.
function LandmarkReaction({kind}:{kind:string}) {
  if(kind==="ann-arbor") return <svg className="landmark-fx maple-fx" viewBox="0 0 100 100" aria-hidden="true">
    {[0,1,2].map((i)=><g className="maple-fall" key={i} style={{"--i":i} as CSSProperties}><path d="M0 -7 L2 -3 L6 -5 L4 -1 L8 0 L5 3 L2 3 L1 6 L-1 3 L-5 3 L-8 0 L-4 -1 L-6 -5 L-2 -3 Z" fill={i===1?"#e5b34a":"#c86b36"} stroke="#875336" strokeWidth="1"/><path d="M0 0 L-1 8" stroke="#875336" strokeWidth=".9"/></g>)}
  </svg>;
  if(kind==="china"||kind==="japan") return <svg className={"landmark-fx steam-fx "+kind+"-fx"} viewBox="0 0 100 100" aria-hidden="true">
    {[0,1,2].map(i=><path key={i} className="steam-wisp" style={{"--i":i} as CSSProperties} d={kind==="china"?`M${65+i*9} 58 q-7 -7 0 -13 t0 -12`:`M${32+i*15} 39 q-7 -8 0 -16 t0 -16`} fill="none" stroke="#fff5d9" strokeWidth={kind==="china"?3:3.3} strokeLinecap="round"/>)}
    {kind==="japan"&&[0,1,2].map(i=><rect key={i} className="grill-ember" x={36+i*13} y={38-i*2} width="2.7" height="3.4" rx=".5" fill="#f3c16b" style={{"--i":i} as CSSProperties}/>)}
  </svg>;
  if(kind==="europe") return <svg className="landmark-fx europe-fx" viewBox="0 0 100 100" aria-hidden="true">
    {[[21,14],[17,37],[25,57],[70,22],[83,25]].map(([x,y],i)=><path key={i} className="tower-star" style={{"--i":i} as CSSProperties} transform={`translate(${x} ${y})`} d="M0 -5 L1.3 -1.3 L5 0 L1.3 1.3 L0 5 L-1.3 1.3 L-5 0 L-1.3 -1.3Z" fill={i%2?"#fff6d7":"#efbe61"}/>)}
  </svg>;
  if(kind==="hollywood") return <svg className="landmark-fx breeze-fx" viewBox="0 0 100 100" aria-hidden="true">
    {[0,1,2].map(i=><path key={i} className="palm-breeze" style={{"--i":i} as CSSProperties} d={`M${12+i*8} ${20+i*9} q9 -5 17 0 t18 -1`} fill="none" stroke="#fff4cd" strokeWidth="2.6" strokeLinecap="round"/>)}
  </svg>;
  return <svg className="landmark-fx bay-fx" viewBox="0 0 100 100" aria-hidden="true">
    {[0,1].map(i=><path key={i} className="bay-ripple" style={{"--i":i} as CSSProperties} d={`M${12+i*14} ${82+i*6} q8 -3 16 0 t16 0 t16 0`} fill="none" stroke="#f7f4dd" strokeWidth="2.4" strokeLinecap="round"/>)}
    <g className="bay-gull" stroke="#fff9e6" strokeWidth="2.4" fill="none" strokeLinecap="round"><path d="M15 34 q4 -6 8 0 q4 -6 8 0"/><path d="M32 24 q3 -4 6 0 q3 -4 6 0"/></g>
  </svg>;
}

export function StageGame({ stage, paused, zh, catImg, stops, onArrive }: Props) {
  const [size,setSize]=useState<SceneSize>({width:390,height:844});
  const landings=useMemo(()=>landingPoints(size),[size]);
  const route=useMemo(()=>smoothRoute(buildLegs(landings)[stage]),[landings,stage]);
  const [phase,setPhase]=useState<Phase>("ready");
  const [position,setPosition]=useState<Point>(route[0]);
  const [facing,setFacing]=useState(route[route.length-1][0]<route[0][0]?-1:1);
  const [stride,setStride]=useState(0);
  const [trail,setTrail]=useState<Trail[]>([]);
  const viewport=useRef<HTMLDivElement>(null);
  const scene=useRef<HTMLDivElement>(null);
  const callback=useRef(onArrive);
  const frameId=useRef(0);
  const announced=useRef(false);
  useEffect(()=>{callback.current=onArrive},[onArrive]);
  useLayoutEffect(()=>{
    const el=scene.current;
    if(!el)return;
    const update=()=>{const next={width:el.clientWidth,height:el.clientHeight};if(next.width&&next.height)setSize(old=>old.width===next.width&&old.height===next.height?old:next);};
    update();
    const observer=new ResizeObserver(update);observer.observe(el);
    return()=>observer.disconnect();
  },[]);
  useLayoutEffect(()=>{
    if(phase==="ready")setPosition(route[0]);
    else if(phase==="arrived")setPosition(landings[stage]);
  },[route,landings,stage,phase]);

  // The camera keeps the player toward the lower third of the screen until we reach the next area.
  useLayoutEffect(()=>{
    const v=viewport.current, s=scene.current;
    if(v&&s) v.scrollTop=Math.max(0,Math.min(s.offsetHeight-v.clientHeight,s.offsetHeight*position[1]/100-v.clientHeight*.74));
  },[position]);
  useEffect(()=>{
    const resize=()=>{const v=viewport.current,s=scene.current;if(v&&s)v.scrollTop=Math.max(0,s.offsetHeight*position[1]/100-v.clientHeight*.74);};
    window.addEventListener("resize",resize);
    return()=>window.removeEventListener("resize",resize);
  },[position]);
  useEffect(()=>{
    if(phase!=="walking"||paused)return;
    const lengths=routeLength(route), total=lengths.reduce((sum,n)=>sum+n,0);
    const duration=Math.max(1800,total*145);
    let start=0,last=route[0],frame=0,lastPrint=0;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    function walk(now:number){
      start ||= now;
      const elapsed=now-start;
      const progress=Math.min(1,elapsed/duration);
      // short acceleration and deceleration; the majority of travel is a steady walk
      const ramp=.12;
      const smooth=progress<ramp?progress*progress/(2*ramp*(1-ramp)):progress>1-ramp?1-(1-progress)*(1-progress)/(2*ramp*(1-ramp)):(progress-ramp/2)/(1-ramp);
      const next=pointAt(route,lengths,total*(reduced?progress:smooth));
      if(Math.abs(next[0]-last[0])>.012)setFacing(next[0]<last[0]?-1:1);
      last=next;
      setPosition(next);
      setStride(reduced?0:Math.floor(elapsed/125)%4);
      if(!reduced&&elapsed-lastPrint>230&&progress<.98){
        lastPrint=elapsed;
        const id=++frameId.current;
        setTrail(old=>[...old.slice(-5),{point:next,id}]);
      }
      if(progress<1)frame=requestAnimationFrame(walk);
      else {setStride(0);setFacing(landmarks[stage][0]<landings[stage][0]?-1:1);setPhase("arrived");}
    }
    frame=requestAnimationFrame(walk);
    return()=>cancelAnimationFrame(frame);
  },[phase,paused,route,stage,landings]);
  useEffect(()=>{
    if(phase!=="arrived"||paused||announced.current)return;
    const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer=window.setTimeout(()=>{announced.current=true;callback.current();},reduced?100:2100);
    return()=>clearTimeout(timer);
  },[phase,paused]);
  const t=(en:string,cn:string)=>zh?cn:en;
  const cat=catImg.includes("toothless")?"toothless":"coalball";
  useEffect(()=>{
    for(let i=0;i<4;i++) {const image=new Image();image.src="/pixel-walk/"+cat+"-walk-"+i+".png";}
    const reactionImage=new Image();reactionImage.src="/pixel-walk/"+cat+"-reaction-"+stage+".png";
  },[cat,stage]);
  const ready=phase==="ready"&&!paused;
  const active=!paused&&(ready||phase==="arrived"&&announced.current);
  const start=()=>{if(ready)setPhase("walking");else if(active)callback.current();};
  return <div className="pixel-walk">
    <div className="pixel-map-viewport" ref={viewport}>
      <div className="pixel-map-scene" ref={scene} aria-label={t("Countryside wedding journey. Tap the glowing landmark to walk there.","婚礼旅程地图，点击发光的地标前往下一站。")}>
        <img className="pixel-terrain" src="/pixel-walk/terrain.png" alt="" draggable={false}/>
        {[ [13,17],[83,33],[43,54],[17,75],[84,91],[56,12] ].map(([x,y],i)=><i key={i} className="pixel-pollen" style={{left:x+"%",top:y+"%","--delay":-i*1.7+"s"} as CSSProperties}/>)}
        {stops.map((stop,index)=>{
          const [x,y]=landmarks[index];
          const current=index===stage;
          const reacting=current&&phase==="arrived"&&!announced.current&&!paused;
          return <button type="button" className="pixel-landmark" data-state={current?"current":index<stage?"done":"next"} data-ready={current&&active} data-effect={reacting?stop.key:undefined} key={stop.key}
            aria-label={phase==="arrived"&&current?t("Open "+stop.title,"查看"+stop.title):t("Walk to "+stop.title,"前往"+stop.title)} aria-current={current?"step":undefined}
            disabled={!current||!active} onClick={start} style={{left:x+"%",top:y+"%"}}>
            {current&&active&&<span className="pixel-ground-glow" aria-hidden="true"/>}
            <img src={"/waypoint-"+stop.key+".webp"} alt="" draggable={false}/>
            {current&&active&&<span className="pixel-destination-glint" aria-hidden="true"/>}
            {reacting&&<LandmarkReaction kind={stop.key}/>}
          </button>;
        })}
        {trail.map(({point,id})=><i key={id} className="pixel-dust" aria-hidden="true" style={{left:point[0]+"%",top:point[1]+"%"}}/>)}
        <button type="button" className="pixel-cat" data-walking={phase==="walking"} data-arrived={phase==="arrived"} data-reaction={phase==="arrived"&&!announced.current?reactions[stage]:undefined} data-stop={stage} aria-label={t("Walk with "+(cat==="toothless"?"Toothless":"Coalball"),"和"+(cat==="toothless"?"无牙":"煤球")+"一起出发")} disabled={!active} onClick={start}
          style={{left:position[0]+"%",top:position[1]+"%","--face":facing} as CSSProperties}>
          <span className="pixel-cat-shadow" aria-hidden="true"/>
          <img src={phase==="arrived"&&!announced.current?"/pixel-walk/"+cat+"-reaction-"+stage+".png":"/pixel-walk/"+cat+"-walk-"+(phase==="walking"?stride:1)+".png"} alt="" draggable={false}/>
          {phase==="arrived"&&!announced.current&&<span className="pixel-arrival" aria-hidden="true"><i/><i/><i/><i/></span>}
        </button>
      </div>
    </div>
    <span role="status" className="pixel-sr-only">{phase==="walking"?t("Walking to "+stops[stage].title,"正在前往"+stops[stage].title):phase==="arrived"?t("Arrived at "+stops[stage].title,"到达"+stops[stage].title):t("Next: "+stops[stage].title,"下一站："+stops[stage].title)}</span>
  </div>
}
