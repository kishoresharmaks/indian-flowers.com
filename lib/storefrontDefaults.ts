export interface StorefrontSubcategoryDefault {
  _id?: string;
  name: string;
  slug: string;
  image?: string;
  order: number;
}

export interface StorefrontCategoryDefault {
  _id?: string;
  name: string;
  slug: string;
  image?: string;
  order: number;
  showOnHome?: boolean;
  subcategories: StorefrontSubcategoryDefault[];
}

export const SOCIAL_LINKS_DEFAULT = {
  facebook: 'https://www.facebook.com/indianflowersusa',
  instagram: 'https://www.instagram.com/indian_flowers_usa/',
  youtube: 'https://www.youtube.com/@Indianflowers-2020',
  pinterest: 'https://www.pinterest.com/indianflowers01/',
} as const;

export const CANONICAL_STOREFRONT_CATEGORIES: StorefrontCategoryDefault[] = [
  {
    _id: 'default-veni-jadai',
    name: 'Veni Jadai',
    slug: 'veni-jadai',
    image: '/uploads/categories/1793364448810-veni__jadai__jewelery_set_nig10.webp',
    order: 0,
    showOnHome: true,
    subcategories: [],
  },
  {
    _id: 'default-strings-and-leaves',
    name: 'STRINGS & LEAVES',
    slug: 'strings-and-leaves',
    image: '/uploads/categories/1793445437309-whatsapp_image_2026-10-31_at_4.45.51_pm.webp',
    order: 1,
    showOnHome: true,
    subcategories: [
      {
        name: 'Strings / Jasmine Strings',
        slug: 'strings-jasmine-strings',
        image: '/uploads/categories/1793706672402-jasmine_category.jpeg',
        order: 1,
      },
      {
        name: 'Pooja Leaves',
        slug: 'pooja-leaves',
        image: '/images/products/prod-mango-leaves-mavilai.jpg',
        order: 2,
      },
      {
        name: 'Pooja Flowers',
        slug: 'pooja-flowers',
        image: '/uploads/categories/1793679646121-south_indian_puja_floral_arrangement.png',
        order: 3,
      },
      {
        name: 'Banana Leaves',
        slug: 'banana-leaves',
        image: '/uploads/categories/1793710176069-banana_category.png',
        order: 4,
      },
      {
        name: 'Decor Items',
        slug: 'decor-items',
        image: '/images/categories/cat-pooja-kits.jpg',
        order: 6,
      },
    ],
  },
  {
    _id: 'default-wedding-garlands',
    name: 'WEDDING GARLANDS',
    slug: 'wedding-garlands',
    image: '/uploads/categories/1793357115741-704858714_1848475316448200_6448343012786409252_n.webp',
    order: 2,
    showOnHome: true,
    subcategories: [
      {
        name: 'Rose Petal Garlands',
        slug: 'rose-petal-garlands',
        image: '/uploads/categories/1793699460638-rose_petal_garland_-_rp48.png',
        order: 2,
      },
      {
        name: 'Button Rose Garlands',
        slug: 'button-rose-garlands',
        image: '/uploads/categories/1793699320920-button_rose_wedding_garland_br30.png',
        order: 3,
      },
      {
        name: 'Lilly Garlands',
        slug: 'lilly-garlands',
        image: '/uploads/categories/1793679363229-lilly_wedding_garland_lg15.png',
        order: 4,
      },
      {
        name: 'Carnation Garlands',
        slug: 'carnation-garlands',
        image: '/uploads/categories/1793699431589-cg19.png',
        order: 5,
      },
      {
        name: 'Exchange Garlands',
        slug: 'exchange-garlands',
        image: '/images/banners/hero-wedding-tif-exch.jpg',
        order: 6,
      },
      {
        name: 'North Indian Garlands',
        slug: 'north-indian-garlands',
        image: '/images/banners/hero-wedding-tif-rose.jpg',
        order: 7,
      },
      {
        name: 'Coconut',
        slug: 'coconut',
        image: '/uploads/categories/1793699256615-wedding_coconut.png',
        order: 9,
      },
    ],
  },
  {
    _id: 'default-house-warming-garlands',
    name: 'HOUSE WARMING GARLANDS',
    slug: 'house-warming-garlands',
    image: '/uploads/categories/1793348547524-house_warming_garlands.webp',
    order: 3,
    showOnHome: true,
    subcategories: [
      {
        name: 'Button Rose Door Garlands',
        slug: 'button-rose-door-garlands',
        image: '/uploads/categories/1793679260033-door_garland_-_dg01__1_.png',
        order: 1,
      },
      {
        name: 'Coconut Thoranam',
        slug: 'coconut-thoranam',
        image: '/uploads/categories/1793700347159-coconut_thoranam.png',
        order: 2,
      },
      {
        name: 'Mango Leaves Thoranam',
        slug: 'mango-leaves-thoranam',
        image: '/uploads/categories/1793700401974-mango_leaves_thoranam.png',
        order: 3,
      },
    ],
  },
  {
    _id: 'default-temple-garlands',
    name: 'TEMPLE GARLANDS',
    slug: 'temple-garlands',
    image: '/uploads/categories/1793357147628-temple_catefory.webp',
    order: 4,
    showOnHome: true,
    subcategories: [
      {
        name: 'Temple and Pooja Garlands',
        slug: 'temple-and-pooja-garlands',
        image: '/images/products/prod-marigold-temple-garland.jpg',
        order: 1,
      },
      {
        name: 'Button Rose Pooja Garlands',
        slug: 'button-rose-pooja-garlands',
        image: '/uploads/categories/1793700963777-button_rose_temple_garlands-br18.png',
        order: 2,
      },
      {
        name: 'Vadamalli Garlands',
        slug: 'vadamalli-garlands',
        image: '/uploads/categories/1793700910050-vadamalli.png',
        order: 4,
      },
      {
        name: 'Green Leaves Garlands',
        slug: 'green-leaves-garlands',
        image: '/uploads/categories/1793700928930-tulasi_garland.png',
        order: 6,
      },
    ],
  },
];
