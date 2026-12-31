# SoD Analyzer

**Who can create a vendor and pay that same vendor?** This offline segregation of duties (SoD) tool traces access through nested roles and direct grants, flags incompatible permissions and lets a reviewer test a proposed fix.

[Sample assignments](examples/assignments.csv) · [Completed findings register](examples/findings.csv) · [Review logic](engine.js)

## Run locally

1. Choose **Code → Download ZIP** on GitHub and extract the whole archive, or clone the repository.
2. Open **index.html** in a current desktop browser with JavaScript enabled. Keep the project files together.
3. The fictional review loads immediately. Use **Save review** to download your changes as JSON before refreshing or closing the tab. **Import** reopens that file.

No installation, server, database or account is needed to run the extracted files. The app works offline.

![Access conflicts with an expired control and the two role paths that triggered FIN-01](preview.png)

## Walk through a review

The snapshot for **30 September 2026** contains 29 assignments for 18 employees. Eight rules produce **10 conflicts across nine employees**. Five are critical. Two conflicts have current controls, one has an expired control and seven have none.

| Open this finding | Try this | What to look for |
| --- | --- | --- |
| Amira Roy · FIN-01 | Trace both paths. Set **As of** to 15 September 2026, then the following day. | Procurement lead inherits AP clerk, which can create vendors. Treasury approver can release payments. Control EX-014 expires after 15 September. The conflict stays visible. |
| Jules Kim · FIN-02 | Choose **Simulate access removal** and select only the direct Release payment grant. | No conflict clears. Payments supervisor also grants release through Treasury approver. Removing the supervisor role alone would remove the ability to prepare payments. |
| Luke Diaz · FIN-01 | Simulate removing Treasury approver. | Both FIN-01 and FIN-02 clear. Review the lost permissions before recommending the change. |

**Edit control** records an independent reviewer, an evidence reference, a description and a validity window. The simulation changes no accounts or assignments. A reviewer still needs to confirm the business need, test the evidence and arrange any real change separately.

## Bring your own sample

Import a UTF-8 CSV with these five headers. Supply one role **or** one direct permission per record. Match names in **Rules** exactly and use consistent names and departments for each employee ID.

```csv
employee_id,name,department,role,permission
E-200,Casey Martin,Finance,AP clerk,
E-200,Casey Martin,Finance,,Release payment
```

This example produces one open FIN-01 finding. A CSV starts a fresh review using the built-in catalogue, today's UTC date and no compensating controls. Importing the included assignment CSV therefore produces ten open findings. **Restore sample** reloads the dated controls.

To customize policy, save a JSON review and edit a copy. Keep `format` set to `sod-v1`. The `catalog` object contains permission names, roles with `grants` and `inherits` arrays, and rules with `left` and `right` permissions. The remaining fields are `rows`, `asOf` and `exceptions`. See [the sample](examples.js) for the complete structure. Import validates the file before replacement.

## How to read the result

- **Scope.** Rules compare effective permissions within a single snapshot. Duplicate assignments count once. The engine retains a shortest explanation for each source of access and rejects cycles, unknown roles and inconsistent employee records.
- **Counting.** One employee and one matching rule yield one finding, even when several roles grant the same permission. Coverage uses inclusive dates. The as-of date changes control status only.
- **Evidence.** **Export CSV** and **Print** include every finding, even when filtered. Choose **Save as PDF** in the print dialog for a portable review. The register contains both paths, severity, control details and a remediation recommendation.
- **Limits.** Use small synthetic or de-identified examples. Inputs are limited to 2 MB, 5,000 assignments and 10,000 findings. The model assumes additive permissions in a common scope. It cannot infer deny policies, transaction limits, activity history or whether an exception actually works. Exported files are plain text.

The policy illustrates separation of duties as described in [NIST SP 800-53 Rev. 5, AC-5](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf). The selected pairs, severities and exceptions are fictional.

## Verify the logic

With Node.js 22 installed, run the following from the project folder. No package installation is needed.

```sh
node --test tests/engine.test.js
```

The tests reproduce the published register, exercise nested and overlapping grants, check date boundaries and validate the CSV import and export. GitHub Actions runs the same command on pushes and pull requests.
