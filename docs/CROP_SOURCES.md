# Crop expansion evidence

The [ICAR-CRIDA Gadag district contingency plan](https://www.icar-crida.res.in/CP-2012/statewiseplans/Karnataka%20%28Pdf%29/UAS%2C%20Dharward/KA9-Gadag%203.2.2011.pdf#page=14) lists chickpea, safflower and sunflower in its rabi cropping systems for deep black soils in Gadag, Karnataka.

| Candidate | Documented context | TODO-VERIFY before ranking |
| --- | --- | --- |
| Chickpea | Gadag, rabi, deep black soil | Current district guidance, rainfall and irrigation fit, duration and sowing window |
| Safflower | Gadag, rabi, deep black soil | Current district guidance, rainfall and irrigation fit, duration and sowing window |
| Sunflower | Gadag, rabi, deep black soil | Current district guidance, rainfall and irrigation fit, duration and sowing window |

The current rules engine does not scope rankings to districts. Keep these candidates out of ranking until suitable local rules and their sources are verified.
FAO estimates sunflower crop water needs at 600 to 1,000 mm. That figure is crop water demand. The application uses rainfall bands and irrigation source, so these figures alone cannot establish sunflower fit scores. [FAO Water and Soil Requirements](https://www.fao.org/4/U3160E/u3160e04.htm)
The active catalog has categorical rain.best/rain.ok and water.best/water.ok fields. It has no numeric rainfall bounds or per-crop irrigation weight. The supplied mm bands and Ky values are provisional inputs for review (TODO-VERIFY; source: user Phase 2 brief). Crop evapotranspiration and yield response to water deficit do not establish fit by irrigation source or by total seasonal rainfall. Gadag evidence applies to the district and soils described in the contingency plan.
FAO Irrigation and Drainage Paper 66, Table 1, reports seasonal yield-response factors of 0.80 for safflower and 0.95 for sunflower. These coefficients apply to relative evapotranspiration deficits and cannot be used as categorical irrigation-source scores. UAS Dharwad recorded heavy rain disrupting a Gadag safflower trial, without establishing a numeric cutoff. [FAO Paper 66](https://www.fao.org/4/i2800e/i2800e.pdf#page=22) [UAS Dharwad proceedings](https://uasd.edu/wp-content/uploads/2.-Rabi-Proceedings-2021-22.pdf#page=37)
