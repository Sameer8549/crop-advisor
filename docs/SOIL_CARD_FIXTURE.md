# Completed soil-card acceptance fixture

The local JPEG is a crop of the soil test table in Figure 1, page 7 of [Governing the soil](https://link.springer.com/content/pdf/10.1007/s10460-022-10327-0.pdf). Only the left-hand measurement table is included. Farmer and sample identifiers are outside the crop.

To reproduce the ignored image with PyMuPDF, open page index 6 and render the rectangle (54, 82, 290, 258) in PDF points at four times scale. Save it as backend/tests/fixtures/soil_card_completed.jpg. The adjacent expected JSON contains the readings independently transcribed from the published table. N, P and K are reported in kg/ha. These readings are for extraction verification only.
