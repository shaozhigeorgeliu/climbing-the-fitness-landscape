/* One physical copy per card. Deck order is randomized by the game engine. */
(() => {
  "use strict";
  const axes = ["Dispersal", "Size", "Fecundity", "Plasticity", "Specialization", "Immunity"];
  const cardId = (prefix, index) => prefix + String(index + 1).padStart(2, "0");
  const activeText = {
    shift: axis => "Raise or lower your " + axes[axis] + " by 1 or 2. This change accumulates.",
    predation: () => "Target a population with Size no greater than yours. Roll 1d6 and transfer that much population size after defenses.",
    parasite: () => "Roll 1d10 against a rival’s Immunity. Take 2 random hand cards on a higher roll, 1 on a tie, or 0 on a lower roll, up to the number they hold.",
    peek: () => "Privately inspect the next Landscape, then shift any one fitness axis up or down by 1. In the final round, you may still shift.",
    draw: () => "Draw 1 Main Deck card.",
    mutualDraw: (axis,lineage) => "Choose another surviving "+lineage+" player. You each draw 1 Main Deck card. Requires 2 cards in the deck."
  };
  const passiveText = {
    reveal: () => "While this Trait is in play, keep the next Landscape Shift face up for all players. Resolve it at the start of its round.",
    tolerance: axis => "Remove up to 2 " + axes[axis] + " mismatch dice during survival.",
    nesting: () => "During reproduction, gain 2 extra population size if Fecundity is 6 or higher.",
    induced: () => "For parasitism checks against you, count your Immunity as 2 higher, up to 10.",
    dormancy: () => "On every Landscape Shift, remove 1 mismatch die from your total before rolling, if any remain.",
    guard: () => "Reduce population size lost to each predation attack by 2.",
    growth: () => "Gain 2 extra population size during reproduction."
  };
  const designs = {
    Animal: [
      ["Seasonal Migration", 0, "peek", "tolerance", 2],
      ["Nesting Colony", 2, "shift", "nesting", 2],
      ["Ambush Jaws", 1, "predation", "tolerance", 2],
      ["Brood Parasitism", 2, "parasite", "growth", 1],
      ["Sentinel Calls", 3, "peek", "guard", 2],
      ["Diet Switching", 4, "peek", "tolerance", 2],
      ["Adaptive Molt", 3, "shift", "tolerance", 2],
      ["Maternal Antibodies", 5, "shift", "growth", 2],
      ["Cooperative Foraging", 4, "mutualDraw", "growth", 2],
      ["Protective Shell", 1, "shift", "guard", 2]
    ],
    Plant: [
      ["Winged Seeds", 0, "peek", "tolerance", 2],
      ["Snap Traps", 4, "predation", "growth", 2],
      ["Haustoria", 4, "parasite", "tolerance", 1],
      ["Canopy Growth", 1, "shift", "tolerance", 2],
      ["Bud Dormancy", 3, "peek", "tolerance", 2],
      ["Seed Banking", 2, "shift", "tolerance", 2],
      ["Induced Defenses", 5, "shift", "induced", 2],
      ["Clonal Runners", 0, "draw", "growth", 2],
      ["Seasonal Leaf Forms", 3, "peek", "growth", 2],
      ["Shared Pollinators", 2, "mutualDraw", "growth", 2]
    ],
    Root: [
      ["Phenotypic Plasticity", 3, "peek", "tolerance", 2],
      ["Resource Switching", 4, "shift", "tolerance", 2],
      ["Mucus Barrier", 5, "shift", "induced", 2],
      ["Rapid Maturation", 2, "shift", "growth", 2],
      ["Dispersal Polymorphism", 0, "peek", "tolerance", 2],
      ["Variable Body Size", 1, "shift", "tolerance", 2],
      ["Environmental Sensing", 3, "peek", "growth", 2],
      ["Standing Diversity", 5, "draw", "reveal", 1],
      ["Resource Storage", 4, "draw", "growth", 2],
      ["Stress Dormancy", 2, "peek", "dormancy", 2]
    ]
  };
  const deck = [];
  Object.entries(designs).forEach(([lineage, entries]) => {
    entries.forEach(([name, axis, active, passive, points]) => {
      const activeRule = activeText[active](axis,lineage);
      const passiveRule = passiveText[passive](axis);
      deck.push({
        id: cardId("T", deck.length), name, type: "trait", axis, lineage, points,
        modifier: 0, active, passive, activeText: activeRule, passiveText: passiveRule,
        text: "Active · " + activeRule + " Passive · " + passiveRule
      });
    });
  });
  const alleles = [
    ["Greater Dispersal", 0, "plus"], ["Site Fidelity", 0, "minus"],
    ["Large at Maturity", 1, "plus"], ["Small at Maturity", 1, "minus"],
    ["Higher Offspring Output", 2, "plus"], ["Lower Offspring Output", 2, "minus"],
    ["Heightened Response", 3, "plus"], ["Buffered Response", 3, "minus"],
    ["Narrow Niche", 4, "plus"], ["Broad Niche", 4, "minus"],
    ["Stronger Resistance", 5, "plus"], ["Reduced Resistance", 5, "minus"],
    ["Wider Tolerance", null, "tolerance"], ["Efficient Capture", null, "amplify"],
    ["Growth Reserve", null, "growth"]
  ];
  const specialAlleles = {
    tolerance: "Attach to any Trait. Remove 1 extra mismatch die on its primary axis.",
    amplify: "Attach to a predation or parasitism Trait. Double the predation roll or the number of cards earned after the Immunity check, up to the resources available.",
    growth: "Attach to any Trait. Gain 1 extra population size during reproduction."
  };
  alleles.forEach(([name, axis, effect], index) => {
    const text = specialAlleles[effect] || "Attach to a " + axes[axis] + " Trait. " +
      (effect === "plus" ? "Add " : "Subtract ") + "1 " + axes[axis] + " per frequency level.";
    deck.push({id: cardId("A", index), name, axis, effect, type: "allele", points: 1, text});
  });
  const mutations = [
    ["Dispersal Shift", "shift", 0, 2], ["Growth Variation", "shift", 1, 2],
    ["Life History Shift", "shift", 2, 2], ["Response Shift", "shift", 3, 2],
    ["Niche Shift", "shift", 4, 2], ["Resistance Shift", "shift", 5, 2],
    ["Predictive Plasticity", "order", null, 1], ["Gene Duplication", "draw", null, 3],
    ["Reproductive Burst", "grow", null, "1d10"], ["Trait Substitution", "substitute", null, 1],
    ["Novel Sensitivity", "mutual", null, 1], ["Recombination", "select", null, 5],
    ["Defensive Curl", "shield", null, 1], ["Resource Theft", "steal", null, 1],
    ["Trait Turnover", "replace", null, 1]
  ];
  mutations.forEach(([name, effect, axis, amount], index) => {
    const text = {
      order: "Privately inspect the next 2 Landscape cards. Choose the top card. Move the other to the bottom of its era, just before its mass extinction. Mass extinctions stay fixed. If only 1 remains, inspect it.",
      mutual: "Choose another surviving player of any lineage. You each draw 1 Main Deck card. Roll 1d6 once and add that much population size to each of you. Requires 2 cards in the deck.",
      substitute: "Reaction · When a rival plays a Trait from hand, discard it and put a compatible Trait from your hand into their gene pool in its place. Requires a legal replacement.",
      shield: "Reaction · When targeted by predation or parasitism, cancel that attack. You are immune to both until the start of your next turn.",
      steal: "On your turn, choose a rival with at least one hand card. Take one random card from their hand.",
      shift: "Raise or lower your " + axes[axis] + " by " + amount + ". This change accumulates.",
      draw: "Draw " + amount + " Main Deck cards.",
      grow: "Gain " + amount + " population size.",
      peek: "Privately inspect the next Landscape, then shift any one axis by 1 in either direction. You may still shift in the final round.",
      select: "Inspect the top " + amount + " Main Deck cards. Keep one and return the rest to the bottom.",
      replace: "Choose one of your Traits. Exchange it for a random compatible Trait from the deck. Discard the old Trait and its attached Allele."
    }[effect];
    deck.push({id: cardId("M", index), name, axis, amount, effect, type: "mutation", points: 0, text});
  });
  // Cutoffs are inclusive and shared by the card text and the scoring engine.
  const objectiveData = [
    ["Genetic Diversity", "Count different Trait axes. Add 1 per different axis hosting an Allele.", [6, 8, 9]],
    ["Deep Roots", "Count Root Traits. Count each Root Trait with an attached Allele twice.", [2, 5, 7]],
    ["Lineage Radiation", "Count Plant or Animal Traits. Count each with an attached Allele twice.", [4, 7, 9]],
    ["Standing Variation", "Count your attached Alleles.", [2, 4, 5]],
    ["Established Variants", "Total the frequency counters on your attached Alleles.", [3, 7, 9]],
    ["Close Fit", "Count axes that exactly match their final optimum.", [3, 5, 6]],
    ["Life at the Extremes", "Count axes with a final value of 1–3 or 8–10.", [2, 4, 5]],
    ["Rapid Colonization", "Add your final Dispersal and Fecundity.", [9, 16, 18]],
    ["Flexible Generalist", "Start at 10. Add your Plasticity and subtract your Specialization.", [10, 15, 17]],
    ["Persistent Defenses", "Start with your Immunity. Add 2 per Immunity Trait and 1 per Allele attached to an Immunity Trait.", [6, 10, 13]]
  ];
  const objectives = objectiveData.map(([name, rule, thresholds], index) => ({
    id: cardId("O", index), name, type: "objective", points: 6, thresholds,
    text: rule + " Score the highest tier reached: " + thresholds.map((n, i) => n + "+ earns " + (i + 1) * 2).join(", ") + " points. Otherwise score 0."
  }));
  const byId = Object.fromEntries(deck.concat(objectives).map(c => [c.id, c]));
  const resolve = c => typeof c === "string" ? byId[c] : c;
  function canAttach(allele, trait) {
    allele = resolve(allele);
    trait = resolve(trait?.card || trait);
    if (!allele || !trait || allele.type !== "allele" || trait.type !== "trait") return false;
    if (allele.effect === "amplify") return ["predation", "parasite"].includes(trait.active);
    return allele.axis === null || allele.axis === trait.axis;
  }
  function scoreObjective(objective, player, values = player.values, peak = player.peaks) {
    const card = byId[resolve(objective)?.id];
    if (!card?.thresholds) return 0;
    const slots = player.traits;
    const axisCount = list => new Set(list.map(s => resolve(s.card).axis)).size;
    const lineageTotal = root => slots.reduce((n, s) =>
      (resolve(s.card).lineage === "Root") === root ? n + 1 + Number(!!s.allele) : n, 0);
    let total;
    switch (card.id) {
      case "O01": total = axisCount(slots) + axisCount(slots.filter(s => s.allele)); break;
      case "O02": total = lineageTotal(true); break;
      case "O03": total = lineageTotal(false); break;
      case "O04": total = slots.filter(s => s.allele).length; break;
      case "O05": total = slots.reduce((n, s) => n + (s.allele ? s.level : 0), 0); break;
      case "O06": total = values.filter((v, i) => v === peak[i]).length; break;
      case "O07": total = values.filter(v => v <= 3 || v >= 8).length; break;
      case "O08": total = values[0] + values[2]; break;
      case "O09": total = 10 + values[3] - values[4]; break;
      case "O10": total = slots.reduce((n, s) => resolve(s.card).axis === 5 ? n + 2 + Number(!!s.allele) : n, values[5]); break;
    }
    return 2 * card.thresholds.filter(n => total >= n).length;
  }
  globalThis.Cards = {axes, deck, main: deck, byId, objectives, canAttach, scoreObjective};
})();
