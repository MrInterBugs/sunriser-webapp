// SPDX-License-Identifier: GPL-3.0-only
// SunRiser project option labels with German translations added in 2026.
// Original contributions remain GPL-3.0-or-later. See timezones.json.license.
// Display-only localisation of the static timezone catalogue; no rules or IDs change.
export const germanTimezoneLabels:Readonly<Record<string,string>> = {
  "(UTC-06:00) Easter": "(UTC-06:00) Osterinsel",
  "(UTC-06:00) Mexico City, Regina, Bahia Banderas, ...": "(UTC-06:00) Mexiko-Stadt, Regina, Bahia Banderas, ...",
  "(UTC-01:00) Azores": "(UTC-01:00) Azoren",
  "(UTC+00:00) Lisbon, Canary, Faroe, ...": "(UTC+00:00) Lissabon, Kanarische Inseln, Färöer, ...",
  "(UTC+01:00) Berlin, Paris, Vienna, ...": "(UTC+01:00) Berlin, Paris, Wien, ...",
  "(UTC+02:00) Athens, Helsinki, Kyiv, ...": "(UTC+02:00) Athen, Helsinki, Kyiv, ...",
  "(UTC+02:00) Cairo": "(UTC+02:00) Kairo",
  "(GMT-12:00) International Date Line West": "(GMT-12:00) Internationale Datumsgrenze West",
  "(GMT-11:00) Midway Island, Samoa": "(GMT-11:00) Midwayinsel, Samoa",
  "(GMT-08:00) Pacific Time (US & Canada)": "(GMT-08:00) Pazifikzeit (USA und Kanada)",
  "(GMT-07:00) Mountain Time (US & Canada)": "(GMT-07:00) Gebirgszeit (USA und Kanada)",
  "(GMT-06:00) Central America": "(GMT-06:00) Mittelamerika",
  "(GMT-06:00) Central Time (US & Canada)": "(GMT-06:00) Zentralzeit (USA und Kanada)",
  "(GMT-06:00) Guadalajara, Mexico City, Monterrey": "(GMT-06:00) Guadalajara, Mexiko-Stadt, Monterrey",
  "(GMT-05:00) Eastern Time (US & Canada)": "(GMT-05:00) Ostküstenzeit (USA und Kanada)",
  "(GMT-05:00) Indiana (East)": "(GMT-05:00) Indiana (Ost)",
  "(GMT-04:00) Atlantic Time (Canada)": "(GMT-04:00) Atlantikzeit (Kanada)",
  "(GMT-03:30) Newfoundland": "(GMT-03:30) Neufundland",
  "(GMT-03:00) Greenland": "(GMT-03:00) Grönland",
  "(GMT-02:00) Mid-Atlantic": "(GMT-02:00) Mittelatlantik",
  "(GMT-01:00) Cape Verde Is.": "(GMT-01:00) Kapverdische Inseln",
  "(GMT-01:00) Azores": "(GMT-01:00) Azoren",
  "(GMT+00:00) Greenwich Mean Time : Dublin, Edinburgh, Lisbon, London": "(GMT+00:00) Mittlere Greenwich-Zeit : Dublin, Edinburgh, Lissabon, London",
  "(GMT+01:00) Amsterdam, Berlin, Bern, Rome, Stockholm, Vienna": "(GMT+01:00) Amsterdam, Berlin, Bern, Rom, Stockholm, Wien",
  "(GMT+01:00) Belgrade, Bratislava, Budapest, Ljubljana, Prague": "(GMT+01:00) Belgrad, Bratislava, Budapest, Ljubljana, Prag",
  "(GMT+01:00) Brussels, Copenhagen, Madrid, Paris": "(GMT+01:00) Brüssel, Kopenhagen, Madrid, Paris",
  "(GMT+01:00) Sarajevo, Skopje, Warsaw, Zagreb": "(GMT+01:00) Sarajevo, Skopje, Warschau, Zagreb",
  "(GMT+01:00) West Central Africa": "(GMT+01:00) Westliches Zentralafrika",
  "(GMT+02:00) Athens, Bucharest, Istanbul": "(GMT+02:00) Athen, Bukarest, Istanbul",
  "(GMT+02:00) Cairo": "(GMT+02:00) Kairo",
  "(GMT+03:00) Moscow, St. Petersburg, Volgograd": "(GMT+03:00) Moskau, St. Petersburg, Wolgograd",
  "(GMT+03:00) Tbilisi": "(GMT+03:00) Tiflis",
  "(GMT+03:30) Tehran": "(GMT+03:30) Teheran",
  "(GMT+04:00) Abu Dhabi, Muscat": "(GMT+04:00) Abu Dhabi, Maskat",
  "(GMT+04:00) Yerevan": "(GMT+04:00) Jerewan",
  "(GMT+05:00) Yekaterinburg": "(GMT+05:00) Jekaterinburg",
  "(GMT+05:00) Islamabad, Karachi, Tashkent": "(GMT+05:00) Islamabad, Karachi, Taschkent",
  "(GMT+05:30) Chennai, Kolkata, Mumbai, New Delhi": "(GMT+05:30) Chennai, Kolkata, Mumbai, Neu-Delhi",
  "(GMT+06:00) Almaty, Novosibirsk": "(GMT+06:00) Almaty, Nowosibirsk",
  "(GMT+08:00) Beijing, Chongqing, Hong Kong, Urumqi": "(GMT+08:00) Peking, Chongqing, Hong Kong, Urumqi",
  "(GMT+08:00) Kuala Lumpur, Singapore": "(GMT+08:00) Kuala Lumpur, Singapur",
  "(GMT+09:00) Osaka, Sapporo, Tokyo": "(GMT+09:00) Osaka, Sapporo, Tokio",
  "(GMT+10:00) Vladivostok": "(GMT+10:00) Wladiwostok",
  "(GMT+11:00) Magadan, Solomon Is., New Caledonia": "(GMT+11:00) Magadan, Salomonen, Neukaledonien",
  "(GMT+12:00) Fiji, Kamchatka, Marshall Is.": "(GMT+12:00) Fidschi, Kamchatka, Marshallinseln"
};

/** Timezone option label in the selected language; only the Clock page uses it. */
export const timezoneLabel=(label:string,locale:'en'|'de')=>locale==='de'?(germanTimezoneLabels[label]??label):label;
