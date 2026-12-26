# Outreach emails

Questions for programs whose websites don't give us everything we need. Send them from the project email. Fill in the parts in [brackets] first.

| Program | Draft | Sent | Answered | May we list it? |
| --- | --- | --- | --- | --- |
| Plumbers Local 24 | [email](plumbers-local-24.md) | | | |
| Steamfitters Local 475 | [email](steamfitters-local-475.md) | | | |
| Holz Technik | [email](holz-technik.md) | | | |
| Bergen County Technical Schools | [email](bergen-county-technical-schools.md) | | | |
| Union County Vocational-Technical Schools | [email](union-county-vocational-technical-schools.md) | | | |
| Morris County Vocational School District | [email](morris-county-vocational-school-district.md) | | | |
| Ocean County Vocational Technical School | [email](ocean-county-vocational-technical-school.md) | | | |

## When a program answers

1. Give Claude four things: the sentences that answer the questions, the date of the reply, the person's job title, and whether they said we may list the program. Leave out their name, email address, phone number and signature.
2. Claude saves each fact as a `provider_confirmation` source (see `docs/ENRICH.md`) and opens a `needs-review` PR.
3. In that PR, compare each quote with the email. A script can't do this part.
4. Keep the email itself in the project inbox. It's the proof, and you'll need it when the answer runs out after 6 months.

If a program says no, don't list it. Write "No" in the table.

This repo is public. Don't save replies, names, or one person's email address here. General office addresses are fine.
