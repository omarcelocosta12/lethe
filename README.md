# LETHE

**English** | [Português](README.pt.md)

[![Tests](https://github.com/omarcelocosta12/lethe/actions/workflows/testes.yml/badge.svg)](https://github.com/omarcelocosta12/lethe/actions/workflows/testes.yml)

**We removed the names. Is it anonymous?** LETHE attacks an "anonymised" file, shows who can still be identified, and helps you fix it.

![The attack brings the names back to a fictional hospital file, and the fix covers them again](docs/img/demo-en.gif)

**[Open the LETHE Red Team demo](https://omarcelocosta12.github.io/lethe/ataque.html?lang=en)** | **[Open LETHE](https://omarcelocosta12.github.io/lethe/?lang=en)**

## What the demo shows

A fictional hospital wants to share 500 records and deleted the names. Date of birth, postcode, sex and diagnosis are still there.

| Attack | Question | Result in the example |
|---|---|---|
| **Single out** | Is anyone unique? | **494** of 500 people |
| **Link** | Does another list bring the names back? | **199** records, using a sports club's member list |
| **Infer** | Does the group give it away? | 6 people in a group where everyone has diabetes |

Cutting the date to the year and the postcode to 4 digits still leaves **62** records linked to a name, but only **25** to the right one. The fix recommended in the demo, chosen by hand, withstands all three attacks and keeps all 500 records. The price is losing the postcode and keeping only the decade of birth. It is not the only option: on the same file, LETHE suggests removing the date of birth and keeping 4 digits of the postcode, which loses slightly less detail by its own measure.

The attacks follow the criteria in the [EDPB Guidelines 02/2026 on Anonymisation](https://www.edpb.europa.eu/system/files/2026-07/edpb_guidelines_202602_anonymisation_v1_en_0.pdf), version 1.0, a draft from July 2026.

## What is in this repository

| Part | What it does |
|---|---|
| **LETHE Red Team** ([`docs/ataque.html`](docs/ataque.html)) | The three attacks and the fix, on a fictional example. English and Portuguese |
| **LETHE** ([`docs/index.html`](docs/index.html)) | The same attacks on your own CSV or Excel file, in English and Portuguese |
| **LETHE command line** ([`src/lethe`](src/lethe)) | Finds personal data, measures k-anonymity and l-diversity, and pseudonymises, for automation. In Portuguese |

With your own file, LETHE also:

- **suggests what each column is, and says why**: with high, medium or low confidence, and asks you to review the uncertain ones;
- **gives tips for your sector**: healthcare, human resources, education or finance, without changing any result;
- **lets you pick the Excel sheet**, and warns about empty columns, misaligned rows and duplicates;
- **sums up the three attacks and says what to do next**, without an overall score that would mean nothing;
- **flags possible data errors**, such as missing, invalid or outlying values, separately from the risk to people;
- **suggests the best fix**: the one that withstands the attacks tested with the smallest loss of detail, favouring the column you need most;
- **shows which columns expose people the most**;
- **finds personal data inside free text in Portuguese**, such as names, addresses, phone numbers and document numbers, and covers it;
- **compares before and after**: what was done to the file, what changed in each attack, what still fails and the detail that was lost;
- **saves a fixed CSV and a report as PDF or HTML** for a data protection officer, with pseudonyms (HMAC) if you want them. The report does not certify that the data is anonymous.

If someone has several records, LETHE counts people, not records. And if it cannot test everything, it says "Inconclusive" instead of "Withstood". The rules are in [`METODO.md`](METODO.md), in Portuguese.

The pages run in the browser and the command runs on your machine. No file is sent anywhere, and a security policy makes the browser block direct network requests from the scripts on these pages. [`SECURITY.md`](SECURITY.md) lists the protections, how they were tested and their limits.

## Command line

Needs Python 3.10 or later.

```bash
pip install -e .
lethe scan tests/fixtures/exemplo.csv
lethe risk tests/fixtures/exemplo.csv --qi codigo_postal --qi idade_faixa --sensivel diagnostico
```

The second command reports k-anonymity of 4, which looks fine, and l-diversity of 1, which is not: one group of four people all share the same diagnosis. The [command line manual](COMANDOS.md), in Portuguese, covers every command.

## How I know the numbers are right

- k-anonymity and l-diversity in JavaScript match [pyCANON](https://github.com/IFCA-Advanced-Computing/pyCANON) on 50 random datasets.
- Counting by person and detecting close values are checked by brute force, in Python, on another 60.
- On the example, the single-out counts, k and l match [ARX](https://github.com/arx-deidentifier/arx) in all 64 cases compared. [`METODO.md`](METODO.md), in Portuguese, has the results, what ARX does not confirm and how to repeat it.
- Both pages are tested in Chromium, Firefox and WebKit, the engine behind Safari, including that they make no network requests once loaded.
- A brute-force test checks that, on the example, none of the fixes LETHE can make loses less detail than the one it suggests and still withstands the attacks. This covers LETHE's suggestion, not the fix chosen by hand for the demo.
- The CSV you download is counted again with pandas and has to match what the page said.
- A test checks the figures above: if the code changes and they do not, it fails.

```bash
pip install -e ".[dev]" playwright && playwright install chromium
python -m pytest -q
npm ci && npm run check
```

## What this does not prove

- **Withstanding the three attacks does not mean anonymous.** It means the file withstood these attacks, with these columns and this list.
- **Pseudonymised data is, in principle, still personal data** under the GDPR.
- **You choose what each column is.** LETHE suggests it, but a wrong choice changes the result.
- **Confidence in a suggestion is a rule, not a probability.** Its accuracy has not been measured on real files.
- **Files have limits:** 50 MB, 300,000 records and 4 million cells.
- **It misses some personal data inside free text.** In [200 fictional notes](METODO.md#o-que-acerta-e-o-que-falha) it fully covered 192 of 205 items, and 73 of 78 names. Expect more misses in real files, so check columns such as notes yourself.
- **It is not the first tool in this field.** [ARX](https://github.com/arx-deidentifier/arx) is far more complete for real anonymisation work. [Anonymeter](https://github.com/statice/anonymeter) measures the same three risks in synthetic data. LETHE is for showing the problem quickly, in Portuguese and English.

Nothing here is legal advice.

## How it was made

I set the goal, chose the approach and approved the design. The [design and build plan](specs/) are in the repository, in Portuguese.

## Licence

MIT, see [LICENSE](LICENSE). The bundled font, Atkinson Hyperlegible Next, is under the [SIL Open Font License](docs/fontes/OFL.txt).
