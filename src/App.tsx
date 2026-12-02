import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { ArrowDown, ArrowRight, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, Copy, Info, Leaf, Menu, MessageCircle, Minus, Package, Plus, Search, ShieldCheck, ShoppingBag, X } from 'lucide-react';
import { products as fallbackProducts } from './data/products';
import type { CartItem, Product } from './types';


function genericizeDemoProducts(items: Product[]): Product[] {
  const counts: Record<string, number> = {};
  return items.map((product) => {
    const category = (product.category || '').toLocaleLowerCase('pt-BR');
    let prefix = 'Produto de Bem-estar';
    if (category.includes('sono') || category.includes('relax')) prefix = 'Suplemento para Sono';
    else if (category.includes('vitamina') || category.includes('mineral')) prefix = 'Complexo de Vitaminas';
    else if (category.includes('performance')) prefix = 'Suplemento de Performance';
    const number = (counts[prefix] || 0) + 1;
    counts[prefix] = number;
    return { ...product, name: prefix + ' ' + String(number).padStart(2, '0') };
  });
}

const DEFAULT_WHATSAPP_NUMBER = '';
type StoreSettings = { store_name:string; tagline:string; announcement:string; logo_url:string; whatsapp_number:string; hero_title:string; hero_description:string; story_title:string; story_description:string; contact_email:string; instagram_url:string };
const DEFAULT_SETTINGS: StoreSettings = { store_name:'Vita Essence', tagline:'Suplementos & Bem-estar', announcement:'Demonstração — marca e produtos fictícios', logo_url:'', whatsapp_number:DEFAULT_WHATSAPP_NUMBER, hero_title:'Bem-estar começa com boas escolhas.', hero_description:'Descubra uma seleção de suplementos, vitaminas e produtos para fazer parte do seu dia a dia — com informação clara e uma compra simples.', story_title:'Pequenas escolhas. Mais intenção no dia.', story_description:'Acreditamos que cuidar de si não precisa ser complicado. Por isso, reunimos produtos em um espaço simples de explorar, com informações para você conhecer cada opção antes de decidir.', contact_email:'', instagram_url:'' };
const CART_KEY = 'vita-essence-demo-cart-v1';
const money = (value: number) => Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

type CheckoutForm = {
  name: string;
  phone: string;
  postalCode: string;
  street: string;
  number: string;
  district: string;
  city: string;
  state: string;
  complement: string;
  reference: string;
  payment: string;
  notes: string;
  remember: boolean;
};

type StorePage = 'home' | 'products' | 'about' | 'info';
type CartStep = 'cart' | 'checkout' | 'ready';
type PreparedOrder = { id: string; message: string; url: string | null; total: number };

const EMPTY_CHECKOUT: CheckoutForm = {
  name: '', phone: '', postalCode: '', street: '', number: '', district: '',
  city: '', state: '', complement: '', reference: '', payment: 'A combinar com a loja',
  notes: '', remember: true,
};

function formatPhoneInput(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits ? '(' + digits : '';
  if (digits.length <= 7) return '(' + digits.slice(0, 2) + ') ' + digits.slice(2);
  if (digits.length <= 10) return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 6) + '-' + digits.slice(6);
  return '(' + digits.slice(0, 2) + ') ' + digits.slice(2, 7) + '-' + digits.slice(7);
}

function normalizeWhatsAppNumber(raw: string): string | null {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 10 || digits.length === 11) digits = '55' + digits;
  return digits.length >= 12 && digits.length <= 15 ? digits : null;
}

function cleanOrderText(value: string, max = 250): string {
  return value.replace(/[*_~`]/g, '').replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, max);
}

function createOrderId(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  try {
    const bytes = new Uint8Array(5);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, byte => alphabet[byte % alphabet.length]).join('');
  } catch {
    return Math.random().toString(36).slice(2, 7).toUpperCase();
  }
}


function ProductImage({ product, className = '' }: { product: Product; className?: string }) {
  return <img className={className} src={product.images?.[0] || product.image} alt={product.name} loading="lazy" onError={(event) => { event.currentTarget.style.opacity = '0'; }} />;
}

function StoreApp() {
  const [catalog, setCatalog] = useState<Product[]>(fallbackProducts);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [page, setPage] = useState<StorePage>('home');
  const [isPageTransitioning, setIsPageTransitioning] = useState(false);
  const [transitionLabel, setTransitionLabel] = useState('');
  const transitionTimers = useRef<number[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogMessage, setCatalogMessage] = useState('');
  const [activeCategory, setActiveCategory] = useState('Todos');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [productImageIndex, setProductImageIndex] = useState(0);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [cartStep, setCartStep] = useState<CartStep>('cart');
  const [checkoutForm, setCheckoutForm] = useState<CheckoutForm>(EMPTY_CHECKOUT);
  const [checkoutErrors, setCheckoutErrors] = useState<Record<string, string>>({});
  const [preparedOrder, setPreparedOrder] = useState<PreparedOrder | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(CART_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CartItem[];
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch { localStorage.removeItem(CART_KEY); }
  }, []);

  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch { /* storage unavailable */ }
  }, [cart]);

  useEffect(() => {
    const hasOverlay = cartOpen || Boolean(selectedProduct) || privacyOpen;
    if (!hasOverlay) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCartOpen(false);
        setSelectedProduct(null);
        setPrivacyOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [cartOpen, selectedProduct, privacyOpen]);

  useEffect(() => {
    setCatalog(genericizeDemoProducts(fallbackProducts));
    setCatalogLoading(false);
  }, []);

  const categoryOptions = useMemo(() => ['Todos', ...Array.from(new Set(catalog.map((p) => p.category).filter(Boolean)))], [catalog]);
  const filteredProducts = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    const result = catalog.filter((p) => {
      if (p.active === false) return false;
      const categoryMatch = activeCategory === 'Todos' || p.category === activeCategory;
      const searchMatch = !term || [p.name, p.category, p.description].some((v) => (v || '').toLocaleLowerCase('pt-BR').includes(term));
      return categoryMatch && searchMatch;
    });
    if (sort === 'price-asc') return [...result].sort((a, b) => a.price - b.price);
    if (sort === 'price-desc') return [...result].sort((a, b) => b.price - a.price);
    if (sort === 'name') return [...result].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    return sort === 'featured' ? [...result].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured))) : result;
  }, [activeCategory, search, sort, catalog]);

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }); }, [page]);

  const transitionNames: Record<StorePage, string> = {
    home: 'Início',
    products: 'Produtos',
    about: 'Nossa essência',
    info: 'Informações',
  };

  function navigateToPage(nextPage: StorePage) {
    if (nextPage === page && !isPageTransitioning) return;

    transitionTimers.current.forEach((timer) => window.clearTimeout(timer));
    transitionTimers.current = [];
    setMobileMenu(false);
    setTransitionLabel(transitionNames[nextPage]);
    setIsPageTransitioning(true);

    const swapTimer = window.setTimeout(() => {
      setPage(nextPage);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }, 340);

    const revealTimer = window.setTimeout(() => {
      setIsPageTransitioning(false);
    }, 820);

    transitionTimers.current.push(swapTimer, revealTimer);
  }

  useEffect(() => () => {
    transitionTimers.current.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);

  function addToCart(product: Product) {
    setCart((current) => {
      const existing = current.find((item) => item.id === product.id);
      if (existing) return current.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      return [...current, { ...product, quantity: 1 }];
    });
    setSelectedProduct(null);
    setCheckoutMessage('');
    setCartStep('cart');
    setCartOpen(true);
  }

  function updateQuantity(id: string, delta: number) {
    setCart((current) => current.map((item) => item.id === id ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0));
    setCheckoutMessage('');
  }

  function setCheckoutField<K extends keyof CheckoutForm>(key: K, value: CheckoutForm[K]) {
    setCheckoutForm(current => ({ ...current, [key]: value }));
    setCheckoutErrors(current => {
      if (!current[key]) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function prepareOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!cart.length) return;
    const id = createOrderId();
    const lines = cart.map(item => `${item.quantity}x ${cleanOrderText(item.name, 90)} — ${money(item.price * item.quantity)}`);
    const message = [
      'VITA ESSENCE — PEDIDO DEMONSTRATIVO',
      '',
      `SIMULAÇÃO #${id}`,
      '',
      ...lines,
      '',
      'TOTAL ILUSTRATIVO: ' + money(cartTotal),
      '',
      'Nenhum pedido foi enviado ou registrado. Esta é apenas uma simulação visual.',
    ].join('\\n');
    setPreparedOrder({ id, message, total: cartTotal, url: null });
    setCartStep('ready');
  }

  async function copyPreparedOrder() {
    if (!preparedOrder) return;
    try {
      await navigator.clipboard.writeText(preparedOrder.message);
      setCopied(true);
      setCheckoutMessage('Resumo demonstrativo copiado.');
    } catch {
      setCheckoutMessage('Não foi possível copiar automaticamente. Tente novamente pelo navegador.');
    }
  }

  function finishOrder() {
    setCart([]);
    setPreparedOrder(null);
    setCheckoutErrors({});
    setCheckoutMessage('');
    setCopied(false);
    setCartStep('cart');
    setCartOpen(false);
  }

  return (
    <div className="storefront">
      {isPageTransitioning && (
        <div className="page-transition" role="status" aria-live="polite" aria-label={'Abrindo ' + transitionLabel}>
          <div className="page-transition-glow" />
          <div className="page-transition-orbit orbit-one" />
          <div className="page-transition-orbit orbit-two" />
          <div className="page-transition-core">
            <span className="page-transition-mark">VE</span>
            <span className="page-transition-dot" />
          </div>
          <div className="page-transition-label">{transitionLabel}</div>
        </div>
      )}
      {isPageTransitioning && (
        <div className="page-transition" role="status" aria-live="polite" aria-label={'Abrindo ' + transitionLabel}>
          <div className="page-transition-glow" />
          <div className="page-transition-orbit orbit-one" />
          <div className="page-transition-orbit orbit-two" />
          <div className="page-transition-core">
            <span className="page-transition-mark">VE</span>
            <span className="page-transition-dot" />
          </div>
          <div className="page-transition-label">{transitionLabel}</div>
        </div>
      )}
      <div className="announcement"><span>{storeSettings.store_name.toUpperCase()}</span><i /> {storeSettings.announcement}</div>
      <header className="site-header">
        <a className="wordmark" href="#inicio" onClick={(e)=>{e.preventDefault();navigateToPage('home');setMobileMenu(false);}} aria-label={storeSettings.store_name + ' — início'}>{storeSettings.logo_url ? <img className="store-logo-image" src={storeSettings.logo_url} alt={storeSettings.store_name}/> : <><span className="wordmark-symbol">v<span>.</span></span><span className="wordmark-type"><strong>{storeSettings.store_name.toLowerCase()}</strong><small>{storeSettings.tagline.toUpperCase()}</small></span></>}</a>
        <nav className={'main-nav ' + (mobileMenu ? 'is-open' : '')} aria-label="Navegação principal">
          <a className={page==='home'?'active':''} href="#inicio" onClick={(e)=>{e.preventDefault();navigateToPage('home');setMobileMenu(false);}}>Início</a>
          <a className={page==='products'?'active':''} href="#produtos" onClick={(e)=>{e.preventDefault();navigateToPage('products');setMobileMenu(false);}}>Produtos</a>
          <a className={page==='about'?'active':''} href="#essencia" onClick={(e)=>{e.preventDefault();navigateToPage('about');setMobileMenu(false);}}>Nossa essência</a>
          <a className={page==='info'?'active':''} href="#informacoes" onClick={(e)=>{e.preventDefault();navigateToPage('info');setMobileMenu(false);}}>Informações</a>
        </nav>
        <div className="header-tools">
          <a className="header-search-link" href="#produtos" onClick={(e)=>{e.preventDefault();navigateToPage('products');}}><Search size={17} /><span>Buscar</span></a>
          <button className="bag-trigger" type="button" onClick={() => setCartOpen(true)} aria-label={'Abrir sacola, ' + cartCount + ' itens'}>
            <ShoppingBag size={19} /><span>Sacola</span><b>{cartCount}</b>
          </button>
          <button className="menu-trigger" type="button" onClick={() => setMobileMenu((v) => !v)} aria-label={mobileMenu ? 'Fechar menu' : 'Abrir menu'}>{mobileMenu ? <X size={21} /> : <Menu size={21} />}</button>
        </div>
      </header>

      <main>
        <section className={'editorial-hero '+(page==='home'?'':'page-hidden')} id="inicio">
          <div className="hero-content">
            <span className="overline"><span /> UMA ESCOLHA PARA CADA ROTINA</span>
            <h1>{storeSettings.hero_title}</h1>
            <p>{storeSettings.hero_description}</p>
            <div className="hero-ctas"><a className="btn-dark" href="#produtos" onClick={(e)=>{e.preventDefault();navigateToPage('products');}}>Explorar produtos <ArrowRight size={17} /></a><a className="underlined-link" href="#essencia" onClick={(e)=>{e.preventDefault();navigateToPage('about');}}>Conheça a Vita Essence <ArrowDown size={15} /></a></div>
            <div className="hero-footnote"><span><ShieldCheck size={16} /> Compra assistida</span><span><Leaf size={16} /> Cuidado em cada escolha</span></div>
          </div>
          <div className="hero-art" aria-label="Seleção de produtos Vita Essence">
            <div className="hero-art-top"><span>VITA ESSENCE</span><span>01 / 03</span></div>
            <div className="hero-photo-main">{catalog[0] && <ProductImage product={catalog[0]} />}</div>
            <div className="hero-photo-secondary">{catalog[1] && <ProductImage product={catalog[1]} />}</div>
            <div className="hero-stamp"><span>VE</span><small>FEITO PARA<br />A SUA ROTINA</small></div>
            <div className="hero-art-caption"><strong>Escolhas conscientes.</strong><span>Uma rotina de cada vez.</span></div>
          </div>
          <div className="hero-index">01 — VITA ESSENCE / WELLNESS</div>
        </section>

        <section className={'benefit-ribbon '+(page==='home'?'':'page-hidden')} aria-label="Diferenciais da loja">
          <div><Package size={19} /><span><strong>Catálogo selecionado</strong><small>Produtos organizados por categoria</small></span></div>
          <div><ShieldCheck size={19} /><span><strong>Informação clara</strong><small>Detalhes disponíveis antes da compra</small></span></div>
          <div><ShoppingBag size={19} /><span><strong>Pedido simplificado</strong><small>Monte sua sacola com facilidade</small></span></div>
        </section>

        <section className={'collection-section page-section '+(page==='products'?'':'page-hidden')} id="produtos"><div className="page-intro"><span className="overline">VITA ESSENCE / CATÁLOGO</span><h1>Produtos para <em>conhecer.</em></h1><p>Explore as categorias, compare informações e encontre os itens disponíveis na loja.</p></div>
          <div className="collection-intro"><div><span className="overline">A SELEÇÃO VITA ESSENCE</span><h2>Encontre o que faz<br /><em>sentido para você.</em></h2></div><p>Explore o catálogo, conheça os detalhes de cada item e monte sua sacola no seu ritmo.</p></div>
          <div className="catalog-controls">
            <label className="catalog-search"><Search size={18} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por produto ou categoria" aria-label="Buscar produtos" /></label>
            <label className="sort-control"><span>Ordenar:</span><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Ordenar produtos"><option value="featured">Relevância</option><option value="name">Nome A–Z</option><option value="price-asc">Menor preço</option><option value="price-desc">Maior preço</option></select><ChevronDown size={15} /></label>
          </div>
          <div className="category-tabs" aria-label="Filtrar por categoria">{categoryOptions.map((category) => <button key={category} type="button" className={activeCategory === category ? 'category-tab active' : 'category-tab'} onClick={() => setActiveCategory(category)}>{category}</button>)}</div>
          {catalogMessage && <p className="catalog-notice"><Info size={15} /> {catalogMessage}</p>}
          <div className="catalog-meta"><span>{catalogLoading ? 'Atualizando catálogo…' : filteredProducts.length + (filteredProducts.length === 1 ? ' produto encontrado' : ' produtos encontrados')}</span><span>PREÇOS EM REAIS (R$)</span></div>
          {filteredProducts.length ? <div className="product-grid">{filteredProducts.map((product, index) => (
            <article className="product-card" key={product.id}>
              <button type="button" className="product-visual" onClick={() => { setProductImageIndex(0); setSelectedProduct(product); }} aria-label={'Ver detalhes de ' + product.name}>
                {product.badge && <span className="product-label">{product.badge}</span>}
                <ProductImage product={product} />
                <span className="quick-view">Ver detalhes <ArrowRight size={15} /></span>
                <span className="product-number">VE / {String(index + 1).padStart(2, '0')}</span>
              </button>
              <div className="product-details"><span className="product-kind">{product.category}</span><button type="button" className="product-name" onClick={() => setSelectedProduct(product)}>{product.name}</button><p>{product.description}</p><div className="product-purchase"><strong>{money(product.price)}</strong><button type="button" onClick={() => addToCart(product)} aria-label={'Adicionar ' + product.name + ' à sacola'}><Plus size={17} /><span>Adicionar</span></button></div></div>
            </article>
          ))}</div> : <div className="no-results"><Search size={25} /><h3>Nenhum produto encontrado</h3><p>Tente outro termo ou remova o filtro de categoria.</p><button type="button" onClick={() => { setSearch(''); setActiveCategory('Todos'); }}>Limpar filtros</button></div>}
          <div className="catalog-bottom"><span>VITA ESSENCE — SELEÇÃO ATUAL</span><a href="#inicio" onClick={(e)=>{e.preventDefault();navigateToPage('home');}}>Voltar ao início <ArrowDown size={14} /></a></div>
        </section>

        <section className={'brand-story page-section '+(page==='about'?'':'page-hidden')} id="essencia">
          <div className="story-image"><div className="story-image-inner"><span>V.</span><small>{storeSettings.store_name.toUpperCase()}<br />{storeSettings.tagline.toUpperCase()}</small></div><span className="story-image-index">EST. VITA ESSENCE</span></div>
          <div className="story-copy"><span className="overline">NOSSA ESSÊNCIA</span><h2>{storeSettings.story_title}</h2><p>{storeSettings.story_description}</p><div className="story-values"><div><span>01</span><strong>Clareza</strong><small>Informações objetivas para escolher com consciência.</small></div><div><span>02</span><strong>Praticidade</strong><small>Uma experiência direta, do catálogo à sacola.</small></div></div><a className="btn-outline" href="#produtos" onClick={(e)=>{e.preventDefault();navigateToPage('products');}}>Conhecer o catálogo <ArrowRight size={16} /></a></div>
        </section>

        <section className={'information-section page-section '+(page==='info'?'':'page-hidden')} id="informacoes">
          <div className="information-heading"><span className="overline">ANTES DE ESCOLHER</span><h2>Informação também<br /><em>faz parte do cuidado.</em></h2></div>
          <div className="information-list">
            <details><summary>Contato da loja <Plus size={17} /></summary><p>{storeSettings.contact_email ? <>E-mail: {storeSettings.contact_email}. </> : <>O atendimento é feito pelo WhatsApp informado no checkout. </>}{storeSettings.instagram_url ? <>Instagram: <a href={storeSettings.instagram_url} target="_blank" rel="noreferrer">visitar perfil oficial</a>.</> : null}</p></details>
            <details><summary>Como faço um pedido? <Plus size={17} /></summary><p>Adicione os produtos à sacola, informe seus dados e o endereço de entrega e confira o resumo. Se o WhatsApp oficial estiver configurado, você poderá abrir a conversa com a mensagem pronta. O pedido só chega à loja depois que você toca em Enviar.</p></details>
            <details><summary>Onde encontro informações completas? <Plus size={17} /></summary><p>Consulte a descrição disponível em cada item. Para composição, modo de uso, advertências e informações regulatórias, confira sempre o rótulo e os dados oficiais do fabricante.</p></details>
            <details><summary>Como confirmo entrega e pagamento? <Plus size={17} /></summary><p>O checkout registra sua preferência de pagamento e o endereço informado. A loja confirma disponibilidade, frete, prazo e formas de pagamento pelo WhatsApp antes de concluir o atendimento.</p></details>
          </div>
        </section>

        <section className={'closing-banner '+(page==='home'?'':'page-hidden')}><div><span className="overline">VITA ESSENCE</span><h2>Seu próximo passo<br />começa com <em>informação.</em></h2></div><a className="btn-cream" href="#produtos" onClick={(e)=>{e.preventDefault();navigateToPage('products');}}>Explorar a seleção <ArrowRight size={17} /></a><span className="closing-mark">g.</span></section>
      </main>

      <footer className="site-footer">
        <div className="footer-main">
          <a className="wordmark footer-wordmark" href="#inicio" onClick={(e)=>{e.preventDefault();navigateToPage('home');}}>{storeSettings.logo_url?<img className="store-logo-image" src={storeSettings.logo_url} alt={storeSettings.store_name}/>:<><span className="wordmark-symbol">v<span>.</span></span><span className="wordmark-type"><strong>{storeSettings.store_name.toLowerCase()}</strong><small>{storeSettings.tagline.toUpperCase()}</small></span></>}</a>
          <p>{storeSettings.tagline}.<br />Uma seleção para acompanhar sua rotina.</p>
          <div className="footer-links"><button type="button" onClick={()=>navigateToPage('products')}>Produtos</button><button type="button" onClick={()=>navigateToPage('about')}>Nossa essência</button><button type="button" onClick={()=>navigateToPage('info')}>Informações</button><button type="button" onClick={() => setPrivacyOpen(true)}>Privacidade</button></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} {storeSettings.store_name}. Todos os direitos reservados.</span><span>SUPLEMENTOS & BEM-ESTAR <i /> FEITO COM INTENÇÃO</span></div>
      </footer>

      {cartOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setCartOpen(false); }}>
        <aside className="cart-panel" role="dialog" aria-modal="true" aria-labelledby="cart-title">
          <div className="panel-heading">
            <div>
              <span className="overline">VITA ESSENCE / SUA SELEÇÃO</span>
              <h2 id="cart-title">{cartStep === 'cart' ? 'Sua sacola' : cartStep === 'checkout' ? 'Dados para entrega' : 'Pedido preparado'} <small>({cartCount})</small></h2>
            </div>
            <button className="round-close" type="button" onClick={() => setCartOpen(false)} aria-label="Fechar sacola"><X size={20} /></button>
          </div>

          <div className="checkout-progress" aria-label="Etapas do pedido">
            <span className={cartStep === 'cart' ? 'active' : 'complete'}><b>1</b> Sacola</span>
            <i />
            <span className={cartStep === 'checkout' ? 'active' : cartStep === 'ready' ? 'complete' : ''}><b>2</b> Entrega</span>
            <i />
            <span className={cartStep === 'ready' ? 'active' : ''}><b>3</b> Envio</span>
          </div>

          {cartStep === 'cart' && (cart.length ? <>
            <div className="cart-lines">{cart.map((item) => <div className="cart-line" key={item.id}>
              <ProductImage product={item} />
              <div className="cart-line-info"><span>{item.category}</span><strong>{item.name}</strong><b>{money(item.price)}</b>
                <div className="quantity-stepper">
                  <button type="button" onClick={() => updateQuantity(item.id, -1)} aria-label="Diminuir quantidade"><Minus size={13} /></button>
                  <span>{item.quantity}</span>
                  <button type="button" onClick={() => updateQuantity(item.id, 1)} aria-label="Aumentar quantidade"><Plus size={13} /></button>
                </div>
              </div>
              <button type="button" className="remove-line" onClick={() => setCart(current => current.filter(line => line.id !== item.id))} aria-label={'Remover ' + item.name}><X size={16} /></button>
            </div>)}</div>
            <div className="cart-summary">
              <div><span>Subtotal dos produtos</span><strong>{money(cartTotal)}</strong></div>
              <small>Frete e prazo são apenas ilustrativos nesta demonstração.</small>
              <button type="button" className="btn-dark checkout-button" onClick={() => { setCartStep('checkout'); setCheckoutMessage(''); setCheckoutErrors({}); }}>
                Continuar para simulação <ArrowRight size={17} />
              </button>
            </div>
          </> : <div className="empty-bag"><ShoppingBag size={35} /><h3>Sua sacola está vazia.</h3><p>Quando encontrar algo interessante, adicione aqui para montar seu pedido.</p><button type="button" className="btn-dark" onClick={() => setCartOpen(false)}>Voltar ao catálogo <ArrowRight size={16} /></button></div>)}

          {cartStep === 'checkout' && <form className="checkout-view" onSubmit={prepareOrder}>
            <div className="checkout-scroll">
              <section className="checkout-section">
                <div className="checkout-section-heading"><span>01</span><div><h3>Simulação de pedido</h3><p>Confira os itens selecionados e gere um resumo ilustrativo.</p></div></div>
                <div className="checkout-demo-note"><Info size={18} /><span>Esta demonstração não solicita nome, telefone, endereço ou dados de pagamento. Nenhuma informação é enviada a uma loja.</span></div>
              </section>
            </div>
            <footer className="checkout-footer">
              <div className="checkout-total"><span>Total ilustrativo</span><strong>{money(cartTotal)}</strong></div>
              <p>Frete, pagamento e entrega não são processados nesta demonstração.</p>
              <button type="submit" className="btn-dark checkout-button">Gerar pedido demonstrativo <ArrowRight size={17} /></button>
            </footer>
          </form>}

          {cartStep === 'ready' && preparedOrder && <div className="order-ready">
            <div className="order-ready-icon"><CheckCircle2 size={31} /></div>
            <span className="overline">VITA ESSENCE / QUASE LÁ</span>
            <h3>Pedido #{preparedOrder.id} preparado.</h3>
            <p>Confira o resumo demonstrativo. Nenhum pedido será enviado ou registrado.</p>
            <div className="order-ready-summary"><div><span>Produtos</span><strong>{money(preparedOrder.total)}</strong></div><div><span>Frete e prazo</span><strong>A confirmar</strong></div></div>
            {preparedOrder.url ? <a className="btn-dark checkout-button" href={preparedOrder.url} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} /> Abrir WhatsApp e enviar</a> : <div className="checkout-warning"><Info size={17} /><span>Esta demonstração não possui integração com WhatsApp, pagamentos ou pedidos reais.</span></div>}
            <button type="button" className="btn-outline checkout-copy" onClick={copyPreparedOrder}><Copy size={16} /> {copied ? 'Resumo copiado' : 'Copiar resumo do pedido'}</button>
            {checkoutMessage && <p className="checkout-feedback">{checkoutMessage}</p>}
            <button type="button" className="checkout-finish" onClick={finishOrder}>Concluir e limpar sacola</button>
          </div>}
        </aside>
      </div>}
      {selectedProduct && <div className="modal-backdrop product-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelectedProduct(null); }}>
        <section className="product-modal" role="dialog" aria-modal="true" aria-labelledby="product-modal-title"><button className="round-close product-modal-close" type="button" onClick={() => setSelectedProduct(null)} aria-label="Fechar detalhes"><X size={20} /></button><div className="product-modal-media"><div className="product-modal-image"><img src={(selectedProduct.images?.length ? selectedProduct.images : [selectedProduct.image])[productImageIndex] || selectedProduct.image} alt={selectedProduct.name} /></div>{(selectedProduct.images?.length || 0) > 1 && <div className="product-gallery-controls"><button type="button" aria-label="Imagem anterior" onClick={() => setProductImageIndex(i => (i - 1 + (selectedProduct.images?.length || 1)) % (selectedProduct.images?.length || 1))}><ChevronLeft size={19}/></button><span>{productImageIndex + 1} / {selectedProduct.images?.length}</span><button type="button" aria-label="Próxima imagem" onClick={() => setProductImageIndex(i => (i + 1) % (selectedProduct.images?.length || 1))}><ChevronRight size={19}/></button></div>}{selectedProduct.video_url && <video className="product-detail-video" src={selectedProduct.video_url} controls playsInline preload="none" />}</div><div className="product-modal-copy"><span className="overline">{selectedProduct.category}</span><h2 id="product-modal-title">{selectedProduct.name}</h2><p>{selectedProduct.description}</p>{selectedProduct.details && <div className="product-extra-details">{selectedProduct.details}</div>}<div className="product-modal-price">{money(selectedProduct.price)}</div><div className="product-modal-note"><Info size={16} /><span>Consulte o rótulo do fabricante para composição, orientações de uso e advertências.</span></div><button type="button" className="btn-dark" onClick={() => addToCart(selectedProduct)}>Adicionar à sacola <Plus size={17} /></button></div></section>
      </div>}

      {privacyOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setPrivacyOpen(false); }}>
        <section className="privacy-modal" role="dialog" aria-modal="true" aria-labelledby="privacy-title"><div className="panel-heading"><div><span className="overline">VITA ESSENCE / TRANSPARÊNCIA</span><h2 id="privacy-title">Privacidade</h2></div><button className="round-close" type="button" onClick={() => setPrivacyOpen(false)} aria-label="Fechar política"><X size={20} /></button></div><div className="privacy-copy"><h3>Como esta loja funciona</h3><p>Esta versão utiliza um catálogo de produtos fictícios definido no próprio código. Não há conexão com banco de dados. A sacola pode ser salva no armazenamento local do seu navegador para que os itens continuem disponíveis quando você voltar ao site.</p><h3>Cookies e rastreamento</h3><p>Esta versão da loja não inclui pixels de publicidade, remarketing ou ferramentas de análise de navegação no código da interface. O site carrega fontes e imagens de serviços externos, que podem receber dados técnicos da conexão, como o endereço IP. A sacola usa armazenamento local do navegador, não um cookie de publicidade. Se ferramentas não essenciais de rastreamento forem adicionadas no futuro, as preferências de privacidade deverão ser apresentadas antes de ativá-las, quando aplicável.</p><h3>Área administrativa</h3><p>O acesso administrativo utiliza autenticação do banco de dados. A área é destinada à gestão da loja e não é necessária para navegar pelo catálogo.</p><h3>Pedidos</h3><p>Os dados preenchidos no checkout são usados para montar o resumo do pedido. Se você marcar “Lembrar meus dados”, nome, telefone e endereço ficam salvos somente no armazenamento local deste navegador. Nenhum pedido é enviado, armazenado ou processado. Frete, pagamento e entrega são apenas elementos ilustrativos.</p><p className="privacy-note">Este texto descreve o funcionamento atual da interface. Antes da operação comercial, complemente a política com a identificação e os canais oficiais do responsável pela loja, os prazos de retenção e os meios para exercer direitos previstos na LGPD.</p></div></section>
      </div>}
    </div>
  );
}

export default function App() {
  return <StoreApp />;
}
