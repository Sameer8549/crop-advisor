# Crop Advisor ML sanity check

The Random Forest is a small, explainable nutrient/climate sanity check only.

**Warning:** this is a clean benchmark dataset; high accuracy does not prove real-field accuracy.

## Metrics

- **random_forest** — accuracy `1.0`, 5-fold CV `1.0`
- **decision_tree** — accuracy `1.0`, 5-fold CV `0.995`
- **logistic_regression** — accuracy `1.0`, 5-fold CV `0.995`

## Limitations

- The dataset may not represent local varieties, soil tests, weather variability, pests, or farmer practice.
- ML output is capped to a small score adjustment and never bypasses the deterministic season filter.
- All agronomy use requires local validation before production decisions.
