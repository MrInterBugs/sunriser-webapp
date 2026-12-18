/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern frontend adapted from the SunRiser project and its workflows.
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Frontend adaptation (2026); see LICENSING.md and LICENSE.
 * Third-party material retains its own terms.
 */
import {parseTime,validateCurve,type Point} from './schedules.js';
// The week as the weekly planner plays it (v1.008 controller): a weekday uses its own
// programme, else the all-days slot 7, else none. A day without a programme has no points
// of its own, so the line runs straight from the last point of an earlier day to the first
// point of a later one, across midnight and from Sunday back to Monday.
export const DAY=1440, WEEK=10080;
/** Monday to Sunday, as weekday slots Sunday=0 .. Saturday=6. */
export const WEEK_DAYS=[1,2,3,4,5,6,0] as const;
export interface WeekDay{weekday:number;slot:number;program:number;viaDefault:boolean}
export interface WeekCurve{days:WeekDay[];vertices:[number,number][];empty:boolean}
export function weekProgram(week:number[],weekday:number,has:(id:number)=>boolean):{id:number;viaDefault:boolean}{
 const own=week[weekday],all=week[7];
 if(Number.isInteger(own)&&own>=1&&has(own))return {id:own,viaDefault:false};
 if(Number.isInteger(all)&&all>=1&&has(all))return {id:all,viaDefault:true};
 return {id:0,viaDefault:false};
}
export function weekCurve(week:number[],programs:{id:number;points:Point[]}[]):WeekCurve{
 const usable=new Map<number,[number,number][]>();
 for(const p of programs)if(!validateCurve(p.points).length)usable.set(p.id,p.points.map(q=>[parseTime(q.time)!,q.percent!] as [number,number]));
 const days:WeekDay[]=[],points:[number,number][]=[];
 WEEK_DAYS.forEach((weekday,slot)=>{
  const program=weekProgram(week,weekday,id=>usable.has(id));
  days.push({weekday,slot,program:program.id,viaDefault:program.viaDefault});
  if(program.id)[...usable.get(program.id)!].sort((a,b)=>a[0]-b[0]).forEach(([m,v])=>points.push([slot*DAY+Math.min(DAY,Math.max(0,m)),v]));
 });
 if(!points.length)return {days,vertices:[[0,0],[WEEK,0]],empty:true};
 if(points.length===1)return {days,vertices:[[0,points[0][1]],[WEEK,points[0][1]]],empty:false};
 const first=points[0],last=points[points.length-1],span=first[0]+WEEK-last[0];
 const edge=span>0?last[1]+(first[1]-last[1])*(WEEK-last[0])/span:first[1];
 const vertices=points.slice();
 if(first[0]>0)vertices.unshift([0,edge]);
 if(last[0]<WEEK)vertices.push([WEEK,edge]);
 return {days,vertices,empty:false};
}
/** Brightness at a minute of the week. */
export function weekLevel(curve:WeekCurve,minute:number){
 const v=curve.vertices,t=Math.min(WEEK,Math.max(0,minute));
 for(let i=1;i<v.length;i++)if(t<=v[i][0]){const [x0,y0]=v[i-1],[x1,y1]=v[i];return x1===x0?y1:y0+(y1-y0)*(t-x0)/(x1-x0);}
 return v[v.length-1][1];
}
