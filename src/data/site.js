// ---------------------------------------------------------------------------
// SITE CONFIG: edit these values, then run `node build.js`.
// Anything marked TODO still needs a real value from Kinetix Media.
// ---------------------------------------------------------------------------
module.exports = {
  name: 'Kinetix Media',
  url: 'https://kinetixsmedia.com',
  tagline: 'Where Creativity Meets Technology.',
  footerTagline: 'Designed to create. Built to grow.',
  description:
    'Kinetix Media is a creative digital growth agency in Pune, India. We combine strategy, creativity and technology to help ambitious businesses build stronger brands and grow online.',
  city: 'Pune',
  region: 'Maharashtra',
  country: 'India',

  // TODO: confirm the public contact details.
  email: 'kinetixsmedia@gmail.com',
  phone: '', // e.g. '+91 98765 43210'. Leave empty to hide.
  whatsapp: '917972187924', // digits only with country code, e.g. '919876543210'. Empty = WhatsApp buttons open the contact page.

  // Form delivery. Paste a Formspree / Web3Forms / Getform endpoint here.
  // While empty, the form opens a pre-filled email (and WhatsApp, if set) so no lead is lost.
  formEndpoint: '',
  web3formsKey: '', // only if you use Web3Forms

  social: {
    instagram: 'https://www.instagram.com/kinetixs.media/',
    facebook: '', // TODO
    linkedin: 'https://www.linkedin.com/in/kinetix-media-3b4b29451/',
  },

  // Founder LinkedIn URLs and photos. Put photos in src/assets/img/founders/.
  founders: [
    {
      slug: 'rahul-rathod',
      name: 'Rahul Rathod',
      role: 'Co-Founder',
      credential: 'IT Engineer',
      education: 'Information Technology Engineering',
      // photo: base name of responsive files in src/assets/img/founders/ (-480/-800/-1200.webp + -800.jpg)
      photo: 'founders/rahul-rathod',
      linkedin: 'https://www.linkedin.com/in/rahul-rathod-0989b622a/',
      // Leadership spotlight (founders + about pages). Facts only from Rahul; extend from LinkedIn when confirmed.
      spotlight: {
        intro: 'Rahul Rathod is the co-founder of Kinetix Media and the engineer behind its technology-first approach. He brings the structured thinking of Information Technology to marketing, so every brand, website and campaign Kinetix builds is creative on the surface and engineered underneath.',
        journey: [
          ['Foundation', 'Information Technology Engineering', 'Trained as an IT engineer, building a systems-driven way of solving problems.'],
          ['Specialisation', 'Technology & digital solutions', 'Focused on websites, digital solutions and how technology can move a business forward.'],
          ['Today', 'Co-Founder, Kinetix Media', 'Leads technology, website strategy and creative-technology integration at Kinetix Media in Pune.'],
        ],
        vision: 'Rahul believes technology should never be the barrier between a good business and its audience. At Kinetix Media, his focus is making sure every idea is backed by solid execution: fast websites, accurate tracking and digital systems that help clients grow.',
        contribution: ['Leads website strategy and development', 'Owns technical execution and quality', 'Connects creative work with technology', 'Builds digital solutions for client growth'],
      },
      bio: 'Rahul Rathod brings an engineering mindset and a technology-first perspective to Kinetix Media. With a background in Information Technology, he focuses on connecting technology, digital innovation and creative execution to build meaningful digital experiences for modern businesses.',
      focus: [
        'Technology and digital innovation',
        'Website strategy and development',
        'Technical execution',
        'Digital solutions',
        'Creative technology integration',
      ],
      lens: 'Technology',
    },
    {
      slug: 'nakul-rathod',
      name: 'Nakul Rathod',
      role: 'Co-Founder',
      credential: 'MBA, United States',
      education: 'MBA, United States',
      photo: 'founders/nakul-rathod',
      linkedin: 'https://www.linkedin.com/in/nakul-rathod-8a2421295/',
      bio: 'Nakul Rathod brings an international business education and management perspective to Kinetix Media. With an MBA from the United States, he focuses on business strategy, brand development, marketing direction and building meaningful relationships with clients.',
      focus: [
        'Business strategy',
        'Marketing and brand positioning',
        'Business development',
        'Client relationships',
        'Business management and growth',
      ],
      lens: 'Strategy',
    },
  ],

  // Only add genuine, client-approved testimonials here.
  // { quote: '', name: '', role: '', company: '' }
  testimonials: [],

  // Only add logos of clients who approved it. { name: '', logo: 'clients/acme.svg' }
  clients: [],
};
