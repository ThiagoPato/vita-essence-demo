import type { Product } from '../types';

export const products: Product[] = [
  {
    id: 'new-melatona',
    name: 'Suplemento para Sono',
    category: 'Sono & Relaxamento',
    description: 'Suplemento de melatonina para complementar a rotina de descanso.',
    price: 39.9,
    image: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?auto=format&fit=crop&w=900&q=80',
    badge: 'Mais vendido',
  },
  {
    id: '4-magnesio',
    name: 'Suplemento de Magnésio',
    category: 'Vitaminas & Minerais',
    description: 'Fórmula com diferentes formas de magnésio para sua rotina.',
    price: 49.9,
    image: 'https://images.unsplash.com/photo-1550572017-edd951b55104?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'omega-life',
    name: 'Suplemento de Ômega 3',
    category: 'Saúde & Bem-estar',
    description: 'Ômega 3 para complementar uma alimentação equilibrada.',
    price: 44.9,
    image: 'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'creatina',
    name: 'Suplemento de Creatina',
    category: 'Performance',
    description: 'Suplemento para quem busca praticidade na rotina de treinos.',
    price: 79.9,
    image: 'https://images.unsplash.com/photo-1593095948071-474c5cc2989d?auto=format&fit=crop&w=900&q=80',
    badge: 'Destaque',
  },
  {
    id: 'new-vita',
    name: 'Complexo de Vitaminas',
    category: 'Vitaminas & Minerais',
    description: 'Complexo de vitaminas e minerais para o dia a dia.',
    price: 54.9,
    image: 'https://images.unsplash.com/photo-1471864190281-a93a3070b6de?auto=format&fit=crop&w=900&q=80',
  },
  {
    id: 'garlic-life',
    name: 'Suplemento de Alho',
    category: 'Saúde & Bem-estar',
    description: 'Suplemento de óleo de alho em cápsulas.',
    price: 42.9,
    image: 'https://images.unsplash.com/photo-1600189029684-9d5d1c5a8f1a?auto=format&fit=crop&w=900&q=80',
  },
];

export const categories = [
  'Todos',
  'Performance',
  'Sono & Relaxamento',
  'Vitaminas & Minerais',
  'Saúde & Bem-estar',
];
