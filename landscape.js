/* Shared optima use the order Dispersal, Size, Fecundity, Plasticity, Specialization, Immunity. */
(() => {
  "use strict";
  const axes = ["Dispersal", "Size", "Fecundity", "Plasticity", "Specialization", "Immunity"];
  const definitions = [
    ["P01","Cambrian Seafloor","Landscape Shift; Animal Expansion",["0+d6","4+1"],"Animal populations gain 1d6 population size."],
    ["P02","Ordovician Reef Expansion","Stable Habitat",["4+2","0-1","2-1"],"The smallest population gains 1d10 population size."],
    ["P03","Ordovician Ice Advance","Habitat Fragmentation; Food Shortage; Retraction",["0+1","3+1","4-1","1-1"],"The largest population loses 1d10 population size."],
    ["P04","Silurian Shores","Landscape Shift; Plant Expansion",["0+2","1-1","2+1"],"Plant populations gain 1d6 population size."],
    ["P05","Devonian Forest Canopy","Canopy Closure",["1+2","4+1","0-1"],"The smallest population gains 1d10 population size."],
    ["P06","Late Devonian Oxygen Crisis","Unassigned Expansion",["1-d6","3+1"],"Unassigned populations gain 1d6 population size."],
    ["P07","Carboniferous Coal Swamps","Stable Habitat",["0-2","1+1","4+1"],""],
    ["P08","Coal Swamps Fragment","Habitat Fragmentation; Retraction",["0+1","3+1","4-1","2+1"],"The largest population loses 1d10 population size."],
    ["P09","Dry Interior of Pangaea","Drought; Short Breeding Window",["3+1","4-2","2+1"],""],
    ["P10","End-Permian Mass Extinction","Food Shortage; Drought",["4-d6","3+d6","1-2","0=d10"],"After the round, each survivor secretly commits to one Objective."],
    ["J01","Triassic Floodplains","",["1+d6","2-2"],"If Size is 7 or higher, remove one Size mismatch die."],
    ["J02","Pangaea Breaks Apart","Habitat Fragmentation",["0+d6","1+1","2-1"],"If Dispersal is 3 or lower, roll one extra event-loss die."],
    ["J03","Sheltered Jurassic Valleys","Stable Habitat",["3-2","4+2","0-1"],"If Plasticity is 5 or lower, remove one Specialization mismatch die."],
    ["J04","Jurassic Conifer Canopy","Canopy Closure",["1+2","4+1","0-1"],"Populations with Size 3 or lower lose 1d10 population size."],
    ["J05","Jurassic Predator Pressure","Pursuit",["1+1","2-2","3+2"],"Animal populations lose 1d6 population size."],
    ["J06","Jurassic Shallow Seas","Stable Habitat",["3-d6","2-1"],"Populations with Size below 5 gain 2d6 population size."],
    ["J07","Flowering Plants Spread","",["4+1","3-2","2+2"],"With Plasticity 5 or higher, draw one card after surviving."],
    ["J08","Cretaceous Inland Seaway","Habitat Fragmentation",["0+2","4+2","2-1"],"Plant populations lose 1d6 population size."],
    ["J09","Established Coastal Forest","Stable Habitat",["1+1","2-2","3-2"],"Set each surviving population below 50 to population size 50."],
    ["J10","End-Cretaceous Mass Extinction","Food Shortage; High Juvenile Mortality",["1=2","2=8","0-d6","4-d6","5=d10","3=d10"],""],
    ["C01","Grassland Expansion","Plant Expansion",["0+2","2+1","4+d6"],"Plant populations gain 1d6 population size."],
    ["C02","Seasonal Deciduous Forests","Plant Expansion; Seasonal Habitat",["3+1","1+d6","0-1"],"Plant populations with Plasticity 6 or higher draw one card after surviving."],
    ["C03","Large Herbivore Radiation","Animal Expansion; Grazing",["1+2","2-d6","0+1"],"Animal populations with Size 6 or higher gain 1d10 population size."],
    ["C04","Ice Age Megafauna Decline","Animal Decline; Climate Change",["0-1","2+1","3-d6","1-1"],"Animal populations with Size 7 or higher lose 1d6 population size."],
    ["C05","Plant Pathogen Epidemic","Leaf Pathogen",["5+d6","4-1","3+1"],"Plant populations with Immunity below 6 roll one extra event-loss die."],
    ["C06","Host-Parasite Arms Race","Gut Parasite",["5+1","4+1","2-2","0-2"],"Animal populations with Immunity below 6 roll one extra event-loss die."],
    ["C07","Post-Disturbance Colonization","Habitat Disturbance; Colonization",["0+2","2+2","1-1","4-1"],"The smallest surviving population gains 1d10 population size."],
    ["C08","Ecological Release","Reduced Competition; Ecological Opportunity",["1+d6","3+1","2+1"],"The smallest surviving population draws two cards."],
    ["C09","Resource Bottleneck","Food Shortage; Resource Scarcity",["1-2","2-2","4-1","3+1"],"The largest population loses 1d10 population size."],
    ["C10","Future Biodiversity Crisis","Habitat Fragmentation; Food Shortage",["5=d10","4=d10","3=d10","1=5","2-d6","0+d6"],"After this round, score your surviving Traits, attached Alleles, and secret Objective."]
  ];
  const cards = definitions.map(([id, name, tags, expressions, effect], index) => {
    const shifts = expressions.map(expression => {
      const [, axis, op, amount] = /^(\d)([+=-])(d?\d+)$/.exec(expression);
      return {axis: Number(axis), op, amount};
    });
    const summary = shifts.map(({axis,op,amount}) => {
      const value = amount.startsWith("d") ? "1" + amount : amount;
      return axes[axis] + (op === "=" ? " set to " : op === "+" ? " +" : " −") + value;
    }).join(", ") + ".";
    return {id, name, era: Math.floor(index / 10), extinction: index % 10 === 9,
      tags: tags ? tags.split("; ") : [], text: [summary, effect].filter(Boolean).join(" "), shifts, effect};
  });
  function apply(card, peaks, players, c) {
    for (const {axis, op, amount} of card.shifts) {
      const value = amount.startsWith("d") ? c.roll(Number(amount.slice(1))) : Number(amount);
      const next = op === "=" ? value : peaks[axis] + (op === "+" ? value : -value);
      peaks[axis] = Math.max(1, Math.min(10, next));
    }
    const live = players.filter(p => c.pop(p) > 0);
    if (!live.length) return;
    function extreme(largest) {
      const values = live.map(p => c.pop(p));
      const limit = largest ? Math.max(...values) : Math.min(...values);
      const tied = live.filter(p => c.pop(p) === limit);
      return tied.length === 1 ? tied[0] : tied[c.roll(tied.length) - 1];
    }
    if (["P02","P05","C07"].includes(card.id)) {
      c.change(extreme(false), c.roll(10)); return;
    }
    if (["P03","P08","C09"].includes(card.id)) {
      c.change(extreme(true), -c.roll(10)); return;
    }
    if (card.id === "C08") { c.draw(extreme(false), 2); return; }
    for (const p of live) {
      const lineage = c.lineage(p), size = c.values(p)[1];
      let delta = 0;
      switch (card.id) {
        case "P01": if (lineage === "Animal") delta = c.roll(6); break;
        case "P04": case "C01": if (lineage === "Plant") delta = c.roll(6); break;
        case "P06": if (lineage !== "Plant" && lineage !== "Animal") delta = c.roll(6); break;
        case "J04": if (size <= 3) delta = -c.roll(10); break;
        case "J05": if (lineage === "Animal") delta = -c.roll(6); break;
        case "J06": if (size < 5) delta = c.roll(6) + c.roll(6); break;
        case "J08": if (lineage === "Plant") delta = -c.roll(6); break;
        case "J09": delta = Math.max(0, 50 - c.pop(p)); break;
        case "C03": if (lineage === "Animal" && size >= 6) delta = c.roll(10); break;
        case "C04": if (lineage === "Animal" && size >= 7) delta = -c.roll(6); break;
      }
      if (delta) c.change(p, delta);
    }
  }
  function survival(card, p, c) {
    const [dispersal, size, , plasticity, , immunity] = c.values(p);
    const remove = [0,0,0,0,0,0];
    if (card.id === "J01" && size >= 7) remove[1] = 1;
    if (card.id === "J03" && plasticity <= 5) remove[4] = 1;
    const extra = (card.id === "J02" && dispersal <= 3) ||
      (card.id === "C05" && c.lineage(p) === "Plant" && immunity < 6) ||
      (card.id === "C06" && c.lineage(p) === "Animal" && immunity < 6);
    return {remove, extra: Number(extra)};
  }
  function after(card, p, c) {
    const plasticity = c.values(p)[3];
    return Number((card.id === "J07" && plasticity >= 5) ||
      (card.id === "C02" && c.lineage(p) === "Plant" && plasticity >= 6));
  }
  globalThis.Landscape = {cards, apply, survival, after};
})();
