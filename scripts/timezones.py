#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Aedan Lawrence.
"""Makes the time zone presets of src/timezones.json from the tz database, which is in the public domain (https://www.iana.org/time-zones).

  scripts/timezones.py ZONEINFO ZONE.TAB [--check]      ZONEINFO: what zic makes of a release's files, with etcetera

There is one preset for each rule that a zone of zone.tab follows now, and one in plain numbers for each offset at which a zone stays all year. None is left
out, so nothing was selected; only the examples are ours: at most three places of a rule, the ones in PLACES first, then the others in the alphabet's order."""
import collections
import json
import pathlib
import re
import sys

TARGET = pathlib.Path(__file__).resolve().parents[1] / 'src/timezones.json'
# Large or well-known places, the first ones first.
PLACES = '''Berlin Madrid Rome Athens Bucharest Helsinki London Lisbon Madeira Dublin Moscow Istanbul Cairo Lagos Kinshasa Algiers Tunis Tripoli Johannesburg
Khartoum Maputo Nairobi Accra Dakar Abidjan Casablanca Riyadh Baghdad Dubai Baku Tbilisi Tashkent Almaty Karachi Kolkata Colombo Dhaka Bishkek Bangkok
Ho_Chi_Minh Novosibirsk Jakarta Shanghai Taipei Singapore Kuala_Lumpur Tokyo Seoul Sydney Melbourne Hobart Brisbane Vladivostok Noumea Auckland Fiji
New_York Toronto Havana Chicago Winnipeg Denver Boise Phoenix Hermosillo Los_Angeles Tijuana Anchorage Honolulu Mexico_City Guatemala Costa_Rica Panama
Jamaica Bogota Lima Caracas La_Paz Manaus Halifax Bermuda Puerto_Rico Santo_Domingo Sao_Paulo Buenos_Aires Montevideo'''.split()

NAMES = {'DumontDUrville': "Dumont d'Urville", 'Kolkata': 'Kolkata, Mumbai, Delhi'}


def rule(path):
    """How a zone's clocks go from now on: the last line of its file, as POSIX writes it."""
    data = path.read_bytes()
    if data[:4] != b'TZif' or data[-1:] != b'\n':
        raise ValueError(f'{path} is no compiled zone')
    return data[:-1].rsplit(b'\n', 1)[1].decode()


def minutes_ahead(text):
    """The minutes that a rule's standard time is ahead of Greenwich."""
    sign, hours, minutes = re.match(r'(?:<[^>]+>|[A-Za-z]+)([+-]?)(\d+)(?::(\d+))?', text).groups()
    return (1 if sign == '-' else -1) * (int(hours) * 60 + int(minutes or 0))


def in_numbers(ahead):
    """The rule of a place that stays so many minutes ahead of Greenwich."""
    hours, minutes = divmod(abs(ahead), 60)
    name = f'{"-" if ahead < 0 else "+"}{hours:02}' + (f'{minutes:02}' if minutes else '')
    return f'<{name}>{"" if ahead <= 0 else "-"}{hours}' + (f':{minutes:02}' if minutes else '')


def presets(zoneinfo, table):
    places = collections.defaultdict(list)
    for line in table.read_text().splitlines():
        if line and not line.startswith('#'):
            zone = line.split('\t')[2]
            places[rule(zoneinfo / zone)].append(zone.rsplit('/', 1)[1])
    for text in [text for text in places if ',' not in text]:
        places[in_numbers(minutes_ahead(text))]
    order = lambda place: (PLACES.index(place) if place in PLACES else len(PLACES), place)
    made = []
    for text, there in places.items():
        ahead = minutes_ahead(text)
        offset = f'UTC{"-" if ahead < 0 else "+"}{abs(ahead) // 60:02}:{abs(ahead) % 60:02}'
        examples = ', '.join(NAMES.get(place, place.replace('_', ' ')) for place in sorted(there, key=order)[:3])
        made.append((ahead, not there, f'{offset} {examples}'.strip(), text))
    return [{'tz': text, 'label': label} for _, _, label, text in sorted(made)]


def main():
    zoneinfo, table = map(pathlib.Path, sys.argv[1:3])
    old = TARGET.read_text()
    new = json.dumps({'presets': presets(zoneinfo, table), 'legacy': json.loads(old)['legacy']}, ensure_ascii=False, indent=1) + '\n'
    if sys.argv[3:] == ['--check']:
        sys.exit(0 if new == old else 'src/timezones.json is not what this release of the tz database gives')
    TARGET.write_text(new)


main()
