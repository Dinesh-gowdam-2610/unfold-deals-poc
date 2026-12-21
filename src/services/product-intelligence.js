function inferProduct(product) {
  const source = [
    product.title || '',
    product.shortDescription || product.description || '',
    ...(Array.isArray(product.features) ? product.features : []),
    ...(Array.isArray(product.tags) ? product.tags : [])
  ].join(' ').toLowerCase();

  const rules = [
    {
      category: 'planner-workbook',
      terms: ['planner', 'workbook', 'business plan', 'journal', 'organizer', 'organiser'],
      scene: 'a refined entrepreneur desk with premium paper stationery, an elegant open notebook, a tablet, subtle office accessories and natural window light',
      audience: 'organised, ambitious creators, independent sellers and small business owners'
    },
    {
      category: 'wall-art',
      terms: ['wall art', 'printable art', 'poster', 'canvas print', 'wall decor'],
      scene: 'a sophisticated contemporary interior with curated framed artwork, tactile natural materials and beautiful architectural light',
      audience: 'design-conscious home decorators'
    },
    {
      category: 'coloring-book',
      terms: ['coloring', 'colouring', 'activity book', 'puzzle book', 'word search'],
      scene: 'a calm reading nook with an attractive printed activity book, pencils, paper textures and soft daylight',
      audience: 'readers seeking relaxing, screen-free activities'
    },
    {
      category: 'party-printable',
      terms: ['party', 'invitation', 'birthday', 'celebration', 'christmas', 'halloween'],
      scene: 'a beautifully styled celebration table with coordinated printable party details, tasteful decorations and warm festive lighting',
      audience: 'hosts planning memorable celebrations'
    },
    {
      category: 'digital-template',
      terms: ['template', 'goodnotes', 'notion', 'spreadsheet', 'digital download', 'pdf bundle'],
      scene: 'a premium digital-creation workspace with a tablet and laptop, elegant desk objects and a softly lit modern studio',
      audience: 'digital creators and productivity-focused customers'
    }
  ];

  const match = rules.find(rule => rule.terms.some(term => source.includes(term)));
  const category = match || {
    category: 'digital-product',
    scene: 'a premium modern workspace styled around a digital product, with tasteful stationery, a tablet and natural cinematic light',
    audience: 'customers looking for practical, well-designed digital resources'
  };

  const features = Array.isArray(product.features) ? product.features.slice(0, 8) : [];
  const included = Array.isArray(product.included) ? product.included.slice(0, 6) : [];

  return {
    category: category.category,
    scene: category.scene,
    audience: category.audience,
    productTitle: product.title || 'Digital Product',
    shortDescription: product.shortDescription || product.description || '',
    keyBenefits: features,
    included,
    format: product.format || 'Digital download',
    price: product.price?.display || '',
    brand: product.brand || 'Unfold Deals',
    imagePath: product.imagePath,
    logoPath: product.logoPath || null
  };
}

module.exports = { inferProduct };
