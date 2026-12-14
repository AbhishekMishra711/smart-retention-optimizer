import mongoose from "mongoose";

const SimulationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    monthly_budget: { type: Number, required: true },
    offer_cost: { type: Number, required: true },
    gross_margin: { type: Number, required: true },
    exclude_sleeping_dogs: { type: Boolean, default: true },
    uplift_net_profit: { type: Number, required: true },
    uplift_roi_pct: { type: Number, required: true },
    propensity_net_profit: { type: Number, required: true },
    n_targeted: { type: Number, required: true },
  },
  { timestamps: true }
);

export const Simulation = mongoose.model("Simulation", SimulationSchema);
