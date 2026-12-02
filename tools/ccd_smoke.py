"""Exercise the live CCD HTTP protocol without the legacy JavaScript plant."""
import json
from urllib.request import Request, urlopen
from uuid import uuid4


def check_service(endpoint, reference):
    def request(payload=None):
        data = None if payload is None else json.dumps(payload).encode()
        req = Request(endpoint, data=data, headers={'Content-Type': 'application/json'})
        with urlopen(req, timeout=120) as response:
            return json.load(response)

    info = request()
    if info.get('backend') != 'golf' or info.get('units') != 'mm':
        raise RuntimeError(f'Unexpected CCD backend: {info}')
    session = 'smoke-' + uuid4().hex
    contacts = []
    # A stationary pose exercises session creation and continuation without
    # duplicating the dynamics solver. Contacts at the reference pose are valid.
    for time in (0, .001):
        result = request(dict(session=session, reset=time == 0,
                              samples=[dict(t=time, pose=list(reference), cutting=False)]))
        if result.get('checked_until') != time or result.get('collision_response') is not False:
            raise RuntimeError(f'CCD did not check the submitted samples: {result}')
        contacts.extend(result['contacts'])
    return dict(checked_until=result['checked_until'], contact_pairs=[c['parts'] for c in contacts])
