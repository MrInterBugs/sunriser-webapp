/*
 * SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Copyright (C) SunRiser project contributors (the published table).
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Adapted for this frontend in 2026; see LICENSING.md and LICENSE.
 */
/** Identifiers, names and display colours as in share/web/js/sunriser_colors_config.js of the SunRiser project's public repository, revision
 * 3de3e3550b5d1869630eeadeecda239f6c110dfb, which is under GPL version 3. In its order, without the two lamps that a controller with 1.008 does not know. */
const published: {id:string; name:string; color:string}[] = [
  {id: "625nm", name: "RED 625nm", color: "#ff5700"},
  {id: "3500k", name: "SUNSET 3500K", color: "#ffc987"},
  {id: "4500k", name: "TROPIC 4500K", color: "#ffdf88"},
  {id: "5500k", name: "DAY 5500K", color: "#ffeede"},
  {id: "6500k", name: "SKY 6500K", color: "#fff9fb"},
  {id: "7500k", name: "POLAR 7500K", color: "#eeefff"},
  {id: "coralmix", name: "CORAL MIX", color: "#dddfff"},
  {id: "11000k", name: "REEF 11000K", color: "#c3d6ff"},
  {id: "13000k", name: "MARINE 13000K", color: "#beceff"},
  {id: "465nm", name: "ROYAL BLUE 465nm", color: "#66a3ff"},
  {id: "growx5", name: "PLANT-GROW / GROWx5", color: "#ff66cc"},
  {id: "aqualumix_amazon_grow", name: "aquaLUMix AMAZON-GROW", color: "#ffdf88"},
  {id: "aqualumix_seawater", name: "aquaLUMix SEAWATER", color: "#beceff"},
  {id: "powermain", name: "powerBEAM HAUPTKANAL", color: "#fff9e5"},
  {id: "powermoon", name: "powerBEAM MOON", color: "#5b9bd5"},
  {id: "powersunrise", name: "powerBEAM SUNRISE", color: "#ffd966"},
  {id: "spotmain", name: "spotBEAM #1 HAUPTLICHT", color: "#fff9e5"},
  {id: "spotmoon", name: "spotBEAM #2 MOON", color: "#5b9bd5"},
  {id: "spotsunrise", name: "spotBEAM #3 SUNRISE", color: "#ffd966"},
  {id: "pump", name: "Minipumpe", color: "#ababab"},
  {id: "co", name: "CO2 Ventil", color: "#33cc33"},
  {id: "custom", name: "Andere Farbe 1", color: "#ffff00"},
  {id: "custompink", name: "Andere Farbe 2", color: "#ff00ff"},
  {id: "customcyan", name: "Andere Farbe 3", color: "#00ffff"},
  {id: "customblue", name: "Andere Farbe 4", color: "#0000ff"},
  {id: "customred", name: "Andere Farbe 5", color: "#ff0000"},
  {id: "aqualumix_freshwater_day_tropic", name: "aquaLUMix FRESHWATER #1 DAY/TROPIC", color: "#ffeede"},
  {id: "aqualumix_freshwater_sky_day", name: "aquaLUMix FRESHWATER #2 SKY/DAY", color: "#fff9fb"},
  {id: "aqualumix_freshwater_blue_mix", name: "aquaLUMix FRESHWATER #3 BLUE MIX", color: "#66a3ff"},
  {id: "aqualumix_freshwater_sunset_red", name: "aquaLUMix FRESHWATER #4 SUNSET/RED", color: "#ffc987"},
  {id: "aqualumix_amazon_grow_tropic_day", name: "aquaLUMix AMAZON-GROW #1 TROPIC/DAY", color: "#ffdf88"},
  {id: "aqualumix_amazon_grow_sky_grow", name: "aquaLUMix AMAZON-GROW #2 SKY/GROW", color: "#fff9fb"},
  {id: "aqualumix_amazon_grow_blue_mix", name: "aquaLUMix AMAZON-GROW #3 BLUE MIX", color: "#66a3ff"},
  {id: "aqualumix_amazon_grow_sunset_red", name: "aquaLUMix AMAZON-GROW #4 SUNSET/RED", color: "#ffc987"},
  {id: "aqualumix_african_sun_sky", name: "aquaLUMix AFRICAN-SUN #1 SKY", color: "#fff9fb"},
  {id: "aqualumix_african_sun_reef_polar", name: "aquaLUMix AFRICAN-SUN #2 REEF/POLAR", color: "#c3d6ff"},
  {id: "aqualumix_african_sun_blue_mix", name: "aquaLUMix AFRICAN-SUN #3 BLUE MIX", color: "#66a3ff"},
  {id: "aqualumix_african_sun_sunset_mix", name: "aquaLUMix AFRICAN-SUN #4 SUNSET MIX", color: "#ffc987"},
  {id: "aqualumix_seawater_marine_reef", name: "aquaLUMix SEAWATER #1 MARINE/REEF", color: "#beceff"},
  {id: "aqualumix_seawater_reef", name: "aquaLUMix SEAWATER #2 REEF", color: "#c3d6ff"},
  {id: "aqualumix_seawater_blue", name: "aquaLUMix SEAWATER #3 BLUE", color: "#66a3ff"},
  {id: "aqualumix_seawater_coral_mix", name: "aquaLUMix SEAWATER #4 CORAL MIX", color: "#dddfff"},
];
/** Identifiers that controllers have stored since, and that the published table lacks. The names say which product it is; the colours are ours. */
const later: typeof published = [
  {id: "UVA", name: "UVA", color: "#8a5cf0"},
  {id: "spotbeam", name: "spotBEAM", color: "#d9ecff"},
  {id: "spotbeam_seawater", name: "spotBEAM SEAWATER", color: "#8fb8f5"},
  {id: "powerbeam3K", name: "powerBEAM", color: "#ffebc2"},
  {id: "powerbeam2K", name: "powerBEAM SEAWATER", color: "#a8c8fa"},
];
/** Which light each of a lamp's outputs has, in their order. Choosing a lamp stores these for its channels, and a controller's settings have to
 * come out as they do with 1.008. */
const outputs: Readonly<Record<string, string[]>> = {
  aqualumix_amazon_grow: ["5500k", "7500k", "465nm", "3500k"],
  aqualumix_seawater: ["7500k", "13000k", "465nm", "UVA"],
  spotbeam: ["5500k", "465nm", "3500k"],
  spotbeam_seawater: ["5500k", "465nm", "3500k"],
  powerbeam3K: ["5500k", "465nm", "3500k"],
  powerbeam2K: ["5500k", "465nm"],
};

/** English for the names that are German in the table. */
export const englishCatalogueNames: Readonly<Record<string, string>> = {
  pump: 'Mini pump', co: 'CO₂ valve',
  custom: 'Other colour 1', custompink: 'Other colour 2', customcyan: 'Other colour 3',
  customblue: 'Other colour 4', customred: 'Other colour 5',
  powermain: 'powerBEAM main channel', spotmain: 'spotBEAM #1 main light',
};
export interface ChannelPreset {id:string; name:string; originalName:string; color:string; replace_me_with?:string[]}
export const presets: ChannelPreset[] = [...published, ...later].map(entry => ({
  ...entry, originalName:entry.name, name:englishCatalogueNames[entry.id] ?? entry.name,
  ...(outputs[entry.id] && {replace_me_with:outputs[entry.id]}),
}));

export function presetName(preset: ChannelPreset, language: 'en'|'de'):string {
 return language==='de'?preset.originalName:preset.name;
}
