/*
 * SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Copyright (C) SunRiser project contributors (the published table).
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Adapted for this frontend in 2026; see LICENSING.md and LICENSE.
 */
export interface ChannelPreset {id:string; name:string; german:string; color:string; replace_me_with?:string[]}
/** The identifiers, the display colours, the names of the lamps and their outputs, and the German ones from the pump on are those of the SunRiser
 * project's public repository (share/web/js/sunriser_colors_config.js, revision 3de3e3550b5d1869630eeadeecda239f6c110dfb, under GPL version 3).
 * Ours are the names of the lights in both languages, the other English names, the order, the five entries marked with a star, which that table
 * lacks and controllers have stored, and which light each of a lamp's outputs has. A controller stores identifiers, never these names. */
const preset = (id:string, color:string, name:string, german=name):ChannelPreset => ({id,name,german,color});
/** A light with one colour temperature or wavelength, which is behind its name: the one that the identifier states. */
const light = (id:string, value:string, color:string, name:string, german:string) => {
  const stated=` (${value.replace(' ','\u00a0')})`;
  return preset(id,color,name+stated,german+stated);
};
/** A lamp: choosing it stores the lights of its outputs for as many channels, and a controller's settings have to come out as they do with 1.008. */
const lamp = (id:string, color:string, name:string, outputs:string[]):ChannelPreset => ({...preset(id,color,name),replace_me_with:outputs});

export const presets: ChannelPreset[] = [
  light("625nm", "625 nm", "#ff5700", "Dawn Glow", "Rotes Morgenlicht"),
  light("3500k", "3500 K", "#ffc987", "Sunrise", "Sonnenaufgang"),
  light("4500k", "4500 K", "#ffdf88", "Warm Daylight", "Warmes Tageslicht"),
  light("5500k", "5500 K", "#ffeede", "Neutral Daylight", "Neutrales Tageslicht"),
  light("6500k", "6500 K", "#fff9fb", "Cool Daylight", "Kühles Tageslicht"),
  light("7500k", "7500 K", "#eeefff", "Cold Daylight", "Kaltes Tageslicht"),
  light("11000k", "11000 K", "#c3d6ff", "Reef Light", "Rifflicht"),
  light("13000k", "13000 K", "#beceff", "Ocean Light", "Meereslicht"),
  light("465nm", "465 nm", "#66a3ff", "Moonlight", "Mondschein"),
  // mixtures, and a band: nothing states one value for them
  preset("coralmix", "#dddfff", "Coral Mix", "Korallenmischung"),
  preset("growx5", "#ff66cc", "Plant Light", "Licht für Pflanzen"),
  preset("UVA", "#8a5cf0", "UVA"),   // *
  lamp("aqualumix_amazon_grow", "#ffdf88", "aquaLUMix AMAZON-GROW", ["5500k", "7500k", "465nm", "3500k"]),
  lamp("aqualumix_seawater", "#beceff", "aquaLUMix SEAWATER", ["7500k", "13000k", "465nm", "UVA"]),
  lamp("spotbeam", "#d9ecff", "spotBEAM", ["5500k", "465nm", "3500k"]),   // *
  lamp("spotbeam_seawater", "#8fb8f5", "spotBEAM SEAWATER", ["5500k", "465nm", "3500k"]),   // *
  lamp("powerbeam3K", "#ffebc2", "powerBEAM", ["5500k", "465nm", "3500k"]),   // *
  lamp("powerbeam2K", "#a8c8fa", "powerBEAM SEAWATER", ["5500k", "465nm"]),   // *
  preset("pump", "#ababab", "Mini Pump", "Minipumpe"),
  preset("co", "#33cc33", "CO₂ Valve", "CO2 Ventil"),
  preset("custom", "#ffff00", "Other Colour 1", "Andere Farbe 1"),
  preset("custompink", "#ff00ff", "Other Colour 2", "Andere Farbe 2"),
  preset("customcyan", "#00ffff", "Other Colour 3", "Andere Farbe 3"),
  preset("customblue", "#0000ff", "Other Colour 4", "Andere Farbe 4"),
  preset("customred", "#ff0000", "Other Colour 5", "Andere Farbe 5"),
  // one output of a lamp, by the name and number that the lamp's maker gives it; most are mixtures
  preset("powermain", "#fff9e5", "powerBEAM Main Channel", "powerBEAM HAUPTKANAL"),
  preset("powermoon", "#5b9bd5", "powerBEAM MOON"),
  preset("powersunrise", "#ffd966", "powerBEAM SUNRISE"),
  preset("spotmain", "#fff9e5", "spotBEAM #1 Main Light", "spotBEAM #1 HAUPTLICHT"),
  preset("spotmoon", "#5b9bd5", "spotBEAM #2 MOON"),
  preset("spotsunrise", "#ffd966", "spotBEAM #3 SUNRISE"),
  preset("aqualumix_freshwater_day_tropic", "#ffeede", "aquaLUMix FRESHWATER #1 DAY/TROPIC"),
  preset("aqualumix_freshwater_sky_day", "#fff9fb", "aquaLUMix FRESHWATER #2 SKY/DAY"),
  preset("aqualumix_freshwater_blue_mix", "#66a3ff", "aquaLUMix FRESHWATER #3 BLUE MIX"),
  preset("aqualumix_freshwater_sunset_red", "#ffc987", "aquaLUMix FRESHWATER #4 SUNSET/RED"),
  preset("aqualumix_amazon_grow_tropic_day", "#ffdf88", "aquaLUMix AMAZON-GROW #1 TROPIC/DAY"),
  preset("aqualumix_amazon_grow_sky_grow", "#fff9fb", "aquaLUMix AMAZON-GROW #2 SKY/GROW"),
  preset("aqualumix_amazon_grow_blue_mix", "#66a3ff", "aquaLUMix AMAZON-GROW #3 BLUE MIX"),
  preset("aqualumix_amazon_grow_sunset_red", "#ffc987", "aquaLUMix AMAZON-GROW #4 SUNSET/RED"),
  preset("aqualumix_african_sun_sky", "#fff9fb", "aquaLUMix AFRICAN-SUN #1 SKY"),
  preset("aqualumix_african_sun_reef_polar", "#c3d6ff", "aquaLUMix AFRICAN-SUN #2 REEF/POLAR"),
  preset("aqualumix_african_sun_blue_mix", "#66a3ff", "aquaLUMix AFRICAN-SUN #3 BLUE MIX"),
  preset("aqualumix_african_sun_sunset_mix", "#ffc987", "aquaLUMix AFRICAN-SUN #4 SUNSET MIX"),
  preset("aqualumix_seawater_marine_reef", "#beceff", "aquaLUMix SEAWATER #1 MARINE/REEF"),
  preset("aqualumix_seawater_reef", "#c3d6ff", "aquaLUMix SEAWATER #2 REEF"),
  preset("aqualumix_seawater_blue", "#66a3ff", "aquaLUMix SEAWATER #3 BLUE"),
  preset("aqualumix_seawater_coral_mix", "#dddfff", "aquaLUMix SEAWATER #4 CORAL MIX"),
];

export function presetName(preset: ChannelPreset, language: 'en'|'de'):string {
 return language==='de'?preset.german:preset.name;
}
