/**
 * The capstone projects attendees pick from at the end of the workshop. Each is a complete small feature built in six
 * steps. Every step has a prompt to paste into C3 Code and a check to confirm it worked. The prompts describe what the
 * attendee wants to see, in plain words; C3 Code decides how to build it. Shown on the Capstone tab of the workshop
 * modal (`WorkshopButton`).
 */

export interface CapstoneStep {
  title: string;
  /** What this step gives you, in plain words. */
  what: string;
  /** The prompt to paste into C3 Code. */
  prompt: string;
  /** How to confirm the step worked, from the screen. */
  check: string;
}

export interface CapstoneProject {
  id: "map" | "planner" | "movers";
  title: string;
  tagline: string;
  /** What attendees end up with. */
  outcome: string;
  /** Skills practised, shown as tags. */
  skills: string[];
  /** Rough time to complete. */
  duration: string;
  steps: CapstoneStep[];
  /** Ways to take it further once the steps are done. */
  stretch: string[];
}

export const CAPSTONE_PROJECTS: CapstoneProject[] = [
  {
    id: "map",
    title: "Sites on a map",
    tagline: "See where the risk is.",
    outcome:
      "A Map page with the four sites as pins, coloured by risk. Click a pin to see what is going on at that site.",
    skills: ["Data", "New screen", "Maps"],
    duration: "About 30 minutes",
    steps: [
      {
        title: "Give each site a location",
        what: "A map needs to know where each site is. Start by adding a location to every site.",
        prompt:
          "I want to show our sites on a map. Give each site a location and fill it in for all four sites. Pick realistic, well spread-out locations.",
        check:
          "C3 Code shows you the four locations it chose and the package has no issues.",
      },
      {
        title: "Draw the map",
        what: "A new page in the navigation with one pin per site.",
        prompt:
          "Add a Map page to the navigation that shows every site as a pin on a map.",
        check: "The Map page opens and shows four pins in the right places.",
      },
      {
        title: "Colour the pins by risk",
        what: 'The map should answer "where should I look first?" at a glance.',
        prompt:
          "Colour each pin by how much risk there is at that site: red if any of its assets is at High risk, amber if the worst is Medium, green otherwise. Add a legend.",
        check:
          "North Plant and West Depot are red; the other two are amber or green; the legend explains the colours.",
      },
      {
        title: "Make the pins talk",
        what: "Clicking a pin should tell you about the site without leaving the map.",
        prompt:
          "When I click a pin, show the site name, how many open work orders it has and its three riskiest assets with their risk. Let me click through to an asset and to the work orders of that site.",
        check:
          "Clicking North Plant lists Cooling Water Pump 2 first and the links open the right pages.",
      },
      {
        title: "Add a map tile to the Dashboard",
        what: "Bring the map into the daily view.",
        prompt:
          "Add a small tile on the Dashboard that says how many sites have an asset at High risk and links to the Map page.",
        check: 'The tile reads "2 of 4 sites" and opens the map.',
      },
      {
        title: "Check it as a technician",
        what: "Technicians only see their own site everywhere else; the map should be no exception.",
        prompt:
          "Check the Map page as the North Plant technician, maria.lopez@example.com. She should only see North Plant. Fix anything she can see that she should not, and tell me what you changed.",
        check: "As Maria the map shows one pin; as yourself it shows four.",
      },
    ],
    stretch: [
      "Size the pins by number of assets",
      "Show a heat layer instead of pins",
      "Filter the map by asset type",
    ],
  },
  {
    id: "planner",
    title: "Maintenance planner",
    tagline: "Turn risk into action.",
    outcome:
      "A Planner page that lists the assets most likely to fail and lets you schedule maintenance for one with a single click.",
    skills: ["Business logic", "New screen", "Roles"],
    duration: "About 30–40 minutes",
    steps: [
      {
        title: "List the assets that need attention",
        what: "The planner starts with a list: risky assets with no maintenance planned yet.",
        prompt:
          "Add a Planner page to the navigation that lists the assets at High or Medium risk that have no maintenance work order open, riskiest first. Show the site, the risk and the main reason for the risk.",
        check: "The page lists 7 assets, Cooling Water Pump 2 at the top.",
      },
      {
        title: "Plan maintenance in one click",
        what: "Turn a row into a work order.",
        prompt:
          'Add a "Plan maintenance" button to each row. It should create a preventive work order for that asset, due within a week, and then show me the work order number.',
        check:
          "Clicking the button shows a new work order number, and the Work Orders page now has 31 open work orders.",
      },
      {
        title: "Assign the right person",
        what: "A work order is only useful if it lands with someone who can do it.",
        prompt:
          "When a work order is planned, assign it to a technician at the same site whose skill matches the asset type, for example an electrical technician for a motor. Prefer the technician with the least open work.",
        check:
          "The planned work order for Cooling Water Pump 2 is assigned to a North Plant mechanical technician.",
      },
      {
        title: "Keep the list honest",
        what: "Once maintenance is planned, the asset should drop off the list, and planning twice should not create two work orders.",
        prompt:
          "After I plan maintenance, remove the asset from the Planner list. If someone plans maintenance for an asset that already has an open preventive work order, show that work order instead of creating another.",
        check:
          "The asset disappears after planning; planning it again from the asset page shows the same work order number.",
      },
      {
        title: "Decide who may plan",
        what: "Admins and technicians plan; technicians only for their own site; nobody else.",
        prompt:
          "Only Admins and Technicians may plan maintenance, and a Technician only for assets at their own site. Hide the button from anyone else and make sure the server refuses it too.",
        check:
          "As maria.lopez@example.com you can plan a North Plant asset but not a West Depot one.",
      },
      {
        title: "Show progress on the Dashboard",
        what: "Make the effect visible.",
        prompt:
          'Add a Dashboard tile that shows how many of the at-risk assets already have maintenance planned, for example "3 of 7", and link it to the Planner page.',
        check: 'After planning three assets the tile reads "3 of 7".',
      },
    ],
    stretch: [
      "Spread the work evenly across technicians",
      "Let the user pick the due date and priority",
      "A weekly calendar of planned work",
    ],
  },
  {
    id: "movers",
    title: "Biggest movers",
    tagline: "Catch assets getting worse, early.",
    outcome:
      "A Dashboard section showing which assets got riskier this week and which improved, each with a small trend line.",
    skills: ["Risk history", "Charts", "Dashboard"],
    duration: "About 30 minutes",
    steps: [
      {
        title: "Compare this week with last week",
        what: "Every asset has a weekly risk history. Start by finding out who moved the most.",
        prompt:
          "Compare each asset's risk today with its risk a week ago and show me the five assets whose risk rose the most and the five that improved the most, with the change.",
        check:
          "Cooling Water Pump 2 tops the rising list, up by about 59 points.",
      },
      {
        title: "Put it on the Dashboard",
        what: "A new section with two short lists.",
        prompt:
          "Add a \"Biggest movers\" section to the Dashboard with two columns, Rising and Improving. For each asset show its name, site, last week's risk, today's risk and the change with an up or down arrow. Clicking an asset opens its page.",
        check:
          "The section shows five assets in each column and the links work.",
      },
      {
        title: "Add a trend line",
        what: "A tiny line per asset shows whether the move is a blip or a trend.",
        prompt:
          "Next to each asset in the Biggest movers section, draw a small line of its risk over the last 12 weeks. Make it red when the risk went up this week and green when it went down.",
        check:
          "Every row has a small line; Cooling Water Pump 2 climbs steeply at the end.",
      },
      {
        title: "Say why",
        what: "A rise means more with a reason next to it.",
        prompt:
          "Under each rising asset, show the main reason its risk is high, in one short line.",
        check:
          'Cooling Water Pump 2 shows "Vibration trend 1.13x the 30-day average".',
      },
      {
        title: "Let the user pick the period",
        what: "A week and a quarter tell different stories.",
        prompt:
          "Let me switch the comparison between 1 week, 4 weeks and 12 weeks ago. The lists and the title should update when I switch.",
        check:
          'Switching to 12 weeks changes the lists and the title says "vs 12 weeks ago".',
      },
      {
        title: "Check it as a technician",
        what: "The section should respect who can see what.",
        prompt:
          "Check the Biggest movers section as the North Plant technician, maria.lopez@example.com. She should only see North Plant assets. Fix anything else she can see.",
        check: "As Maria the lists only contain North Plant assets.",
      },
    ],
    stretch: [
      "Highlight assets that crossed into High this week",
      "Compare sites instead of assets",
      "Send a summary of the movers by e-mail",
    ],
  },
];
