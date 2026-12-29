# Sources for youth programs

What we found when we checked official sources for the people we most want to help (December 27, 2026). **Nothing here is a listing yet.** Every fact still has to go through `docs/ENRICH.md`, and pages may have changed since.

"Usable" means our verifier could read an official page with real details. "Leads only" means official data that names programs but can't back up a listing.

## Summary

| Source | Result | Why |
|---|---|---|
| Union apprenticeships | **Usable** | 9 unions have readable pages with rules or how to apply. Many require age 18, so few fit ages 14–17. |
| Free summer programs at universities and science centers | **Usable, some** | 2 ready now. Others are blocked or missing details. |
| Dual enrollment at county colleges | **Usable** | 10 colleges have readable pages. 3 give an exact price. |
| NJ Youth Corps | **Usable, some** | The state page and 4 local sites are readable. 3 sites refuse us. |
| Summer youth jobs | **Usable, some** | Newark and Sussex County have pages. Most areas haven't posted 2027. Cities and employers are in `data/universe/summer-jobs.json` and `youth-employers.json`. |
| County workforce board youth programs | **Usable, some** | Newark and Union County have good pages. No statewide list, so each county has to be found. |
| YouthBuild | **Usable, one** | Isles in Trenton. The newest federal award list has no New Jersey program. |
| Job Corps | **Usable, already listed** | 4 programs at the Edison center. |
| State grant award lists (NJDOL) | **Leads only** | Spreadsheets with names and jobs, but no ages, dates or websites. |
| State construction trades directory (NJDOL) | **Leads only** | A PDF with every building trades union and its website. |
| apprenticeship.gov | **Leads only** | The partner finder page has a download of every sponsor, 1,807 of them in New Jersey. It gives names and places, but no ages or dates, and doesn't say who is hiring. The list is in `data/universe/apprenticeship-sponsors.json`. |

For how much of New Jersey we cover, run `npm run coverage`.

## Best candidates

| Program | Who | Cost or pay | Dates on the page | Page |
|---|---|---|---|---|
| Partners in Science, Liberty Science Center | Rising grades 11–12, age 16 by July 1 | Stipend when you finish | **Apply by January 17, 2027** | [lsc.org](https://lsc.org/education/educators/partners-in-science) |
| Rutgers RITMS Summer Research | Entering grades 10–12, age 16+ | Tuition-free | Apply by February 1 (no year given) | [ritms.rutgers.edu](https://ritms.rutgers.edu/education-training/graduate-and-undergraduate-education-and-training/ritms-summer-research-program/) |
| Newark Summer Youth Employment | Newark residents 14–24 | Paid job | 2026 closed April 27, 2027 not posted | [newarkyouthonestop.org](https://www.newarkyouthonestop.org/faqs) |
| Summer Youth Employment, Project Self-Sufficiency | Rising sophomores and juniors, with income and residency rules | Paid job | July and August 2027 | [projectselfsufficiency.org](https://www.projectselfsufficiency.org/summer-youth-employment-program) |
| NJ Youth Corps, Sussex and Warren | 16–25, left high school | Weekly stipend | Not posted | [projectselfsufficiency.org](https://www.projectselfsufficiency.org/new-jersey-youth-corps) |
| NJ Youth Corps, Mercer | 16–25, left high school | Stipend up to $1,400 | Not posted | [mccc.edu](https://www.mccc.edu/community_youth_jkc_corps.shtml) |
| NJ Youth Corps, Union | 16–25, left high school | Check the page | Not posted | [uwguc.org](https://www.uwguc.org/nj-youth-corps-union-county) |
| NJ Youth Corps, Phillipsburg | 16–25, left high school | Check the page | Not posted | [njycphillipsburg.com](https://www.njycphillipsburg.com/) |
| Isles Youth Institute, Trenton (YouthBuild) | Mercer County residents 16–24 | Not on the page | Not posted | [isles.org](https://isles.org/services/education-and-job-training/) |
| Union County youth career center | 14–21 in school, 16–24 out of school, with barriers | Some paid work | Not posted | [uwguc.org](https://www.uwguc.org/comprehensive-career-one-stop-youth-programs) |

## Dual enrollment

| College | Who | Price on the page |
|---|---|---|
| [Warren](https://www.warren.edu/academics/dual-enrollment/) | Warren County high school students | Free |
| [Middlesex](https://middlesexcollege.edu/admissions/high-school-dual-enrollment/) | Grades 10–12, age 15+ | $150 per course for county residents, plus books |
| [Raritan Valley](https://www.raritanval.edu/education-for-everyone/what-you-need/take-college-courses-at-your-high-school/) | Usually grades 11–12, 3.0 GPA | $240 per course (2026–27) |
| [Rowan College of South Jersey](https://www.rcsj.edu/admissions-aid/collegiate-high-school/high-school-option-program/) | Ages 14–18 | $75 off per credit, so the final price needs checking |
| [Union](https://www.ucc.edu/admissions/admissions-process/high-school-dual-enrollment/) | Juniors and seniors, age 16+, 3.0 GPA | Regular tuition |
| [Burlington](https://rcbc.edu/high-school-students) | High school students | 25% off some online courses, so the final price needs checking |
| [Brookdale](https://www.brookdalecc.edu/admissions/getting-started/dual-enrollment-for-high-school-students/), [Morris](https://www.ccm.edu/admissions/high-school-dual-enrollment/), [Salem](https://www.salemcc.edu/admissions/current-high-school), [Atlantic Cape](https://atlanticcape.edu/one-stop/student-types/high-school/index.php) | High school students | No full price on these pages |

Essex and NJIT are already listed. Still to check: Bergen, Camden, Hudson, Ocean and Sussex. Passaic refuses our crawler.

## Union apprenticeships

Several take applications for only a few days or weeks, so dates matter.

| Union | What the page gives |
|---|---|
| [Electricians Local 164](https://ibew164.org/training.aspx) | Lottery sign-up **January 4–8, 2027**. The rules are in PDFs, which the verifier can't read. |
| [Construction laborers](https://www.njlaborers.org/tri-funds/union-apprenticeships-nj) | Free training, no experience needed. No ages or dates. |
| [Sheet metal workers Local 27](https://www.smwlu27.org/recruitment-resources/apprenticeship-recruitment) | $24.91 an hour to start, age 18. 2026 applications closed April 2. |
| [Operating engineers Local 825](https://www.iuoe825.org/home/join/apprenticeship/) | Age 18, diploma, driver's license. The last round opened October 19. |
| [Plumbers and pipefitters Local 9](https://www.ualocal9.org/training/apprenticeship) | Age 18, diploma, driver's license. Usually once a year. |
| [Bricklayers](https://www.bacnj.com/become-an-apprentice) | Starts with 12 weeks of unpaid training. Reviews applications 3–4 times a year. |
| [Cement masons and plasterers Local 592](https://opcmia592.com/training-center/apprenticeship-program/) | Open to anyone of legal working age. Applications February 1 to March 15, with a fee. |
| [Sprinkler fitters Local 696](https://www.sprinklerfitters696.org/apprenticeship.aspx) | Age 18, $60 test fee. Dates vary. |
| [Sheet metal workers Local 19](https://www.smartlu19.org/apprenticeship/) | $50 application fee. The page is about Philadelphia, so New Jersey details need checking. |

Carpenters are already listed. Plumbers Local 24 and Steamfitters Local 475 are drafts. We couldn't connect to Electricians 102 and 269, Sheet metal 25, Boilermakers 28, Insulators 32 and 89, Plasterers 29, Elevator constructors 1 or the state Building Trades Council. For Electricians 351, 400 and 456, Pipefitters 274 and 322, and Ironworkers 11 and 399, the home page has no application details.

## Official data that gives leads

- **Pre-apprenticeship (PACE), high school to apprenticeship (YTTW) and apprenticeship (GAINS) awards:** spreadsheets on the [NJDOL grants page](https://www.nj.gov/labor/research-info/grants.shtml). They give each group's name, funding, number served and jobs. Start with PACE and YTTW awards to schools and training centers: Hopeloft, Hunterdon County Vocational, East Orange, Egg Harbor Township, Orange, Woodbury and the Carpenters Technical Center.
- **Construction trades:** the [state directory (PDF, March 2025)](https://www.nj.gov/labor/career-services/assets/PDFs/NEW%20JERSEY%20CONSTRUCTION%20TRADES%20DIRECTORY%20033125%202025.pdf).
- **Summer jobs:** the state is putting [$9 million into summer 2027 jobs for ages 14–24](https://www.nj.gov/labor/lwdhome/press/2026/20261105_SYWEP.shtml). Local boards run them. The state expects to name the winners by April 1, 2027, and applications open after that. Their pages are on the watchlist as `state-jobs`.
- **YouthBuild:** [2025](https://www.dol.gov/sites/dolgov/files/ETA/youth/pdfs/2025YB.pdf) and [2024](https://www.dol.gov/sites/dolgov/files/ETA/youth/pdfs/2024YB.pdf) federal awards. The New Jersey programs in 2024 were Isles (Trenton) and Hopeloft (Bridgeton). [2023](https://www.dol.gov/sites/dolgov/files/ETA/youth/pdfs/2023YB.pdf) had YouthBuild Newark. We haven't checked whether Hopeloft or Newark still take students.
- **NJ Youth Corps:** the [state page](https://www.nj.gov/labor/career-services/special-services/youth/njyouthcorps.shtml) and Kean's [list of sites](https://www.kean.edu/offices/entrepreneurial-education-initiatives-eei/new-jersey-youth-corps/nj-youth-corps-locations).

## Refused or missing

- **Refuse our crawler, so we leave them alone:** Princeton Plasma Physics Lab, Princeton Science Outreach, TCNJ's pre-college office, Atlantic County, and the Youth Corps pages for New Brunswick and Paterson.
- **No details on the page:** Vineland Youth Corps, NJCDC in Paterson.
- **Couldn't connect:** Jersey City's website.
- **Not for high school students:** Hudson County Community College's free summer tuition is only for its own students.
