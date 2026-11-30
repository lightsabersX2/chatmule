# Security

## Report a vulnerability

Please report a security problem privately, not in a public issue. Open the **Security** tab of this repository and choose **Report a vulnerability**. Only the maintainer can read the report.

Describe what you found, the Chatmule version (shown on `chrome://extensions`), the browser and the chat site, and the steps that show the problem. You get a reply in the same report.

## Supported versions

Security fixes go into the newest version in the Chrome Web Store. Older versions do not get fixes.

## What Chatmule can reach

Chatmule asks the browser for three permissions:

- `activeTab` lets Chatmule read the tab you have open, and only after you click the Chatmule button.
- `scripting` lets Chatmule run its reader in that tab.
- `storage` keeps your settings and short-term data. What each version keeps is listed in the [privacy policy](https://lightsabersx2.github.io/chatmule/privacy.html).

The extension makes no network requests of its own. A scanner in the test suite (`scripts/check-no-network.js`) searches the source for known network calls and checks the permissions in the manifest. It finds known patterns only. It does not prove what the browser, a chat site or the app you open a file in will fetch.

In a public issue, please use a made-up chat, never a real one.

No outside organisation has certified or audited Chatmule.
