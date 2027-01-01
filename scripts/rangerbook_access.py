"""Signed-in access to the Rangerbook PvP data API from GitHub Actions.

GitHub proves which repository is running, so no API key has to be stored here.
The workflow needs `permissions: id-token: write`."""
import os

import requests

ACCESS_URL = "https://pvp-data.warmycat.com/access/github"


def access_headers():
    url, token = os.getenv("ACTIONS_ID_TOKEN_REQUEST_URL"), os.getenv("ACTIONS_ID_TOKEN_REQUEST_TOKEN")
    if not url or not token:
        return {}
    try:
        identity = requests.get(url + "&audience=rangerbook-data", headers={"Authorization": "Bearer " + token}, timeout=15)
        identity.raise_for_status()
        answer = requests.post(ACCESS_URL, headers={"Authorization": "Bearer " + identity.json()["value"]}, timeout=15)
        answer.raise_for_status()
        return {"X-RB-Pass": answer.json()["pass"]}
    except (requests.RequestException, KeyError, ValueError) as error:
        # The data request that follows reports the refusal if access is really required.
        print(f"Rangerbook access pass unavailable: {type(error).__name__}")
        return {}
