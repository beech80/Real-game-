"""Connectors that are designed but DISABLED until the user provides an account, key, license or SDK access.

Each entry says what it would do, what it needs, and what turns it on. Calling one raises Disabled. Enabling one
is a human decision recorded in knowledge/decision-log.md; paid ones also need a "spend" approval per use.
"""
from __future__ import annotations

from ..base import Connector, Disabled

DISABLED = {
    "meshy": {"does": "text/image to 3D drafts (placeholder art only, never hero art without approval)",
              "needs": ["MESHY_API_KEY", "paid plan decision", "allowed host api.meshy.ai"], "paid": True},
    "fab": {"does": "buy/download marketplace assets with license capture into the registry",
            "needs": ["Epic account", "Fab license terms per asset", "human approval per purchase"], "paid": True},
    "substance": {"does": "Substance 3D texturing via Automation Toolkit",
                  "needs": ["Adobe Substance license", "SUBSTANCE_* paths on the workstation"], "paid": True},
    "tracker": {"does": "mirror the task graph into Linear/Jira/GitHub Projects",
                "needs": ["choice of tracker", "API token in the vault"], "paid": False},
    "wwise": {"does": "audio middleware import/build (optional; MetaSounds is the default)",
              "needs": ["Audiokinetic license", "Wwise install"], "paid": True},
    "eos": {"does": "Epic Online Services: accounts, lobbies, achievements",
            "needs": ["EOS product/sandbox/deployment ids", "client id/secret in the vault"], "paid": False},
    "steam": {"does": "Steamworks: depots, achievements, store builds",
              "needs": ["Steamworks partner account", "app id", "steamcmd credentials in CI vault"], "paid": True},
    "console_sdks": {"does": "PlayStation / Xbox / Switch platform adapters and cert checks",
                     "needs": ["console developer agreements", "SDK access", "NDA storage location chosen by the user"],
                     "paid": True},
    "sentry": {"does": "crash and error reporting for builds",
               "needs": ["Sentry org + DSN in the vault", "privacy review (children's game)"], "paid": False},
    "localization": {"does": "string export/import with a translation vendor or TMS",
                     "needs": ["vendor choice", "API key in the vault"], "paid": True},
    "perforce": {"does": "P4 for large binary content if git LFS stops scaling",
                 "needs": ["Helix Core server", "P4 credentials"], "paid": True},
}


class DisabledConnector(Connector):
    enabled = False

    def __init__(self, name: str, *a, **kw):
        if name not in DISABLED:
            raise KeyError(name)
        super().__init__(*a, **kw)
        self.name = name
        self.info = DISABLED[name]

    def call(self, op: str):
        return self.run(op, lambda: None)  # raises Disabled before fn runs


__all__ = ["DISABLED", "DisabledConnector", "Disabled"]
