# Chrome Web Store media verification

Run the [Release integrity workflow](../.github/workflows/release-integrity.yml) for the candidate commit. Its macOS job checks the images in `store/` with Apple Vision OCR, validates their dimensions and format, and compares their SHA-256 digests with `store/reviewed-media.json`. Run the same check locally on macOS with `npm run check:store-media`. The extension ZIP build remains platform independent.

When adding or changing an asset, view the final raster at full size and inspect its writing, logos, and visual design. Use actual product UI with synthetic data or clearly identify a demo. Check for promotional badges, endorsements, rankings, Google or Chrome UI lookalikes, and obsolete product claims. In particular, keep claims such as “100% free,” “recommended,” “premium,” “#1,” and “new” out of images. OCR can miss stylised or small text and does not recognise impersonated visuals.

After visual review, record the SHA-256 of the exact reviewed file in `store/reviewed-media.json` and commit it with the asset. Run the gate and use those exact files in the Developer Dashboard. Before requesting review, compare the draft preview with the checked files and verify every locale, the description and any linked video manually against the current policies. Repeat the check for any asset swapped in the Dashboard. The repository check has no Dashboard access and does not certify Google approval.

- [Chrome Web Store programme policies](https://developer.chrome.com/docs/webstore/program_policies/)
- [Chrome Web Store rejection guidance](https://developer.chrome.com/docs/webstore/troubleshooting/#deceptive-behavior)
- [Chrome Web Store image requirements](https://developer.chrome.com/docs/webstore/images)
