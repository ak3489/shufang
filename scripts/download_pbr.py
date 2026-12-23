"""Download the CC0 Poly Haven maps used by the library scene."""
from hashlib import md5
from pathlib import Path
from urllib.request import Request, urlopen
import json

DESTINATION = Path(__file__).resolve().parents[1] / 'src' / 'assets' / 'pbr'
ASSETS = {'fine_grained_wood': 'wood', 'granite_tile_02': 'slate'}
MAPS = [('Diffuse', '2k', 'color'), ('nor_gl', '1k', 'normal'), ('Rough', '1k', 'rough')]
HEADERS = {'User-Agent': 'Mozilla/5.0'}


def fetch(url):
    with urlopen(Request(url, headers=HEADERS), timeout=60) as response:
        return response.read()


def main():
    DESTINATION.mkdir(parents=True, exist_ok=True)
    for asset, name in ASSETS.items():
        metadata = json.loads(fetch('https://api.polyhaven.com/files/' + asset))
        for kind, resolution, label in MAPS:
            item = metadata[kind][resolution]['jpg']
            data = fetch(item['url'])
            if md5(data).hexdigest() != item['md5']:
                raise ValueError('Unexpected checksum for ' + item['url'])
            (DESTINATION / f'{name}-{label}.jpg').write_bytes(data)


if __name__ == '__main__':
    main()
