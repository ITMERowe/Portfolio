// The home is built from this list. Add a project = add one entry (and its page + spec in docs/design/).
//   type:      programming | graphic-design | professional
//   published: false keeps it off the home entirely (professional work, until cleared to post)
//   featured:  false keeps it off the home but still in the full index (/work/, not built yet)
//   ground/fg: the preview card's colours, taken from the project's own palette
export const TYPES = {
  programming: 'Programming',
  'graphic-design': 'Graphic design',
  professional: 'Professional',
};

export const projects = [
  {
    id: 'coscard', type: 'graphic-design', title: 'Coscard: Tayama Edition',
    pitch: 'Cosplay business cards made to be flipped.',
    ground: '#fde100', fg: '#0d0c0e', wipe: '#d91e25', // the page itself opens red
    hero: '../art/coscard-stack.webp', heroFit: 'scene', href: '../coscard/',
    published: true, featured: true,
  },
  {
    id: 'typr', type: 'programming', title: 'TYPR',
    pitch: 'A free, offline auto typer for Windows.',
    ground: '#161617', fg: '#f2f2f2', hero: '../typr/dark.png', heroFit: 'window', href: '../typr/',
    published: true, featured: true,
  },
  {
    id: 'cntr', type: 'programming', title: 'CNTR',
    pitch: 'An offline sales counter for convention booths.',
    ground: '#1e1e1e', fg: '#f2f2f2', outline: '#fd6e6e', // dark like the page's first part; coral rim on the device
    hero: '../cntr/mock.webp', heroFit: 'window', href: '../cntr/',
    published: true, featured: true,
  },
];

// The left half of the home. DRAFT: fields listed in `placeholders` are made up or lorem ipsum, to be replaced by you.
// The dev console lists them while any remain. Real (from the repos): the handle, the links, the focus and the stack.
export const profile = {
  name: 'ITMERowe',
  statement: 'Small tools, careful graphics.', // PLACEHOLDER
  bio: 'I build small, careful tools and the graphics around them. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.', // PLACEHOLDER
  stack: ['C#', '.NET 8', 'TypeScript', 'JavaScript', 'three.js', 'Vite', 'Capacitor', 'HTML', 'CSS'], // from the repos
  links: [
    { label: 'GitHub', href: 'https://github.com/ITMERowe' },
    { label: 'Linktree', href: 'https://qrkit.to/0XQ8P' },
  ],
  placeholders: ['statement', 'bio'],
};
