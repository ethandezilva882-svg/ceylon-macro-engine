export const TYPE_LABEL = {
  RATE_HIKE: "Rate hike",
  RATE_CUT: "Rate cut",
  LKR_DEPRECIATION: "LKR depreciation",
  INFLATION_SPIKE: "Inflation spike",
  INFLATION_NORMALISATION: "Inflation normalisation",
};
export const labelFor = (t) => TYPE_LABEL[t] ?? t;
