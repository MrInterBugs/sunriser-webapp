/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern SunRiser frontend; see LICENSING.md and LICENSE.
 */
// One channel's planned day, as drawn by the Overview and by the time preview in Lighting tools.
// Pure helpers; no requests.
import {levelAt,type Point,type ScheduleChannel,type WeeklyProgram} from './schedules.js';
import {weekCurve,weekLevel,WEEK_DAYS,DAY} from './weekcurve.js';
import {PWM_DEFAULT_DIMMER_MAX} from './pwm.js';

export interface PlannedDay {
  mode:'daily'|'weekly'|'fixed';
  /** Planned level in percent at a minute of today. */
  level:(minute:number)=>number;
  /** The points set for today; empty for a fixed level or a day without a program. */
  points:Point[];
  /** Weekly channels: the program assigned to today, if there is one. */
  program?:WeeklyProgram;
  /** Weekly channels: nothing is assigned today, so neighbouring days decide the level. */
  unassigned:boolean;
}
/** Undefined for channels that follow no plan (no schedule, or a mode this interface only preserves). */
export function plannedDay(channel:ScheduleChannel,programs:WeeklyProgram[],weekday:number,fixed?:number):PlannedDay|undefined{
  if(channel.manager===1)return {mode:'daily',points:channel.points,level:m=>levelAt(channel.points,m),unassigned:false};
  if(channel.manager===2){
    const curve=weekCurve(channel.week,programs),slot=WEEK_DAYS.indexOf(weekday as typeof WEEK_DAYS[number]);
    const program=programs.find(p=>p.id===curve.days[slot]?.program);
    return {mode:'weekly',points:program?.points??[],program,level:m=>weekLevel(curve,slot*DAY+m),unassigned:!program};
  }
  if(channel.manager===3&&fixed!==undefined){
    const level=Math.min(100,fixed/PWM_DEFAULT_DIMMER_MAX*100);
    return {mode:'fixed',points:[],level:()=>level,unassigned:false};
  }
}
