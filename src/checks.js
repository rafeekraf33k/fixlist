// Every check the product sells. `run` returns { s, found, fix } where s is
// pass | warn | fail | na. `why` and `how` also power the free /guides pages.
import { phonesIn, linkedNumber, isWritten, same, differentKinds, pretty } from './phones.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const quote = (s, n = 90) => `"${s.length > n ? s.slice(0, n - 1) + '…' : s}"`;
const attr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const P = (found) => ({ s: 'pass', found });
const W = (found, fix) => ({ s: 'warn', found, fix });
const F = (found, fix) => ({ s: 'fail', found, fix });
const NA = (found) => ({ s: 'na', found });
// Words that come with website designs and builders. Each one is only ever there because nobody replaced it.
const FILLER = /lorem ipsum|dolor sit amet|consectetur adipi|just another wordpress (?:site|weblog)|click (?:the )?edit button to change this text|(?:add|enter|insert|put|type|write) your (?:own )?(?:text|content|paragraph|description) here|your (?:text|content) goes here|this is an example page\. it.s different from a blog post|i am (?:a )?text block|hello world!? welcome to wordpress|reallygreatsite|123 anywhere st|123 street,? new york|(?:info|hello|contact|support|mail)@(?:example|yourdomain|yoursite|yourcompany|yourwebsite|mysite)\.com/i;
const examples = (list, n = 5) => list.slice(0, n).join('\n') + (list.length > n ? `\n…and ${list.length - n} more` : '');

export const CATEGORIES = {
  search: 'Easy to find',
  trust: 'Safe and working',
  speed: 'Quick on a phone',
  customers: 'Easy to deal with',
  access: 'Open to everyone',
};

export const CHECKS = [
  {
    id: 'google-allowed', cat: 'search', weight: 10, effort: 'Quick',
    name: 'Google is allowed to list the page', problem: 'Your page tells Google not to list it',
    why: 'A leftover "noindex" setting or a blocking robots.txt hides the whole page from search results. It is often switched on while a site is being built, then forgotten.',
    how: ['Look for a "discourage search engines" or "hide from search" setting in your website builder and switch it off.', 'Remove any robots meta tag that contains "noindex".', 'In robots.txt, make sure there is no "Disallow: /" line for all crawlers.'],
    run: (c) => {
      const tag = `${c.meta('robots')} ${c.meta('googlebot')} ${c.headers['x-robots-tag'] || ''}`;
      if (/noindex|\bnone\b/i.test(tag)) return F('The page carries a "noindex" instruction.', '<meta name="robots" content="index, follow">');
      if (c.robotsBlocked) return F('robots.txt blocks crawlers from the whole site.', 'User-agent: *\nAllow: /');
      return P('No blocking instruction found.');
    },
  },
  {
    id: 'page-title', cat: 'search', weight: 8, effort: 'Quick',
    name: 'Page title', problem: 'Your page title is missing or the wrong length',
    why: 'The title is the blue link people see in Google and the label on the browser tab. A clear one says what you do and where, and it is the first thing a searcher judges.',
    how: ['Write 30 to 60 characters: main service, location, then business name.', 'Give every page its own title.', 'In most builders this is under Page settings, then SEO title.'],
    run: (c) => {
      const t = c.title;
      const fix = `<title>Your main service in Your Town | ${c.brand}</title>`;
      if (!t) return F('No title was found.', fix);
      if (/^(home|homepage|welcome|untitled|index|my site)$/i.test(t)) return F(`The title is just ${quote(t)}.`, fix);
      if (t.length < 20) return W(`${quote(t)} is only ${t.length} characters.`, fix);
      if (t.length > 65) return W(`${quote(t)} is ${t.length} characters, so Google will probably cut it off.`, fix);
      return P(`${quote(t)} (${t.length} characters)`);
    },
  },
  {
    id: 'meta-description', cat: 'search', weight: 6, effort: 'Quick',
    name: 'Search description', problem: 'Your search description is missing or the wrong length',
    why: 'This is the short text Google can show under your link. Without it Google picks a scrap of your page, which rarely sells what you do.',
    how: ['Write 70 to 160 characters that say what you offer, who it is for and what to do next.', 'Give each page its own description.', 'In most builders this is under Page settings, then Meta description.'],
    run: (c) => {
      const d = c.meta('description');
      const fix = `<meta name="description" content="${attr(c.brand)} offers [main service] in [town]. [One reason to choose you]. Call or book online today.">`;
      if (!d) return F('No description was found.', fix);
      if (d.length < 50) return W(`${quote(d)} is only ${d.length} characters.`, fix);
      if (d.length > 170) return W(`The description is ${d.length} characters, so the end will probably be cut off.`, fix);
      return P(`${d.length} characters: ${quote(d)}`);
    },
  },
  {
    id: 'main-heading', cat: 'search', weight: 5, effort: 'Quick',
    name: 'One clear main heading', problem: 'Your page has no single main heading',
    why: 'The main heading (H1) tells visitors, screen readers and search engines what the page is about.',
    how: ['Set the headline at the top of the page to "Heading 1".', 'Use only one, and make the others Heading 2 or 3.', 'Say what you do, not only "Welcome".'],
    run: (c) => {
      const h = c.$('h1').map((_, e) => c.text(e)).get();
      const real = h.filter(Boolean);
      if (!real.length) return F(h.length ? 'The main heading has no text.' : 'No main heading (H1) was found.', `<h1>Your main service in Your Town</h1>`);
      if (real.length > 1) return W(`${real.length} main headings were found:\n${examples(real.map((x) => quote(x)))}`, `<h1>${attr(real[0].slice(0, 90))}</h1>\n<!-- change the other h1 tags to h2 -->`);
      return P(quote(real[0]));
    },
  },
  {
    id: 'enough-text', cat: 'search', weight: 5, effort: 'Some work',
    name: 'Enough readable text', problem: 'Your page has very little text to read',
    why: 'Search engines need words to work out what to show you for. Text that only appears after scripts run is also read later and less reliably, and some crawlers never see it.',
    how: ['Aim for at least 250 useful words on the homepage: services, area covered, prices or how it works.', 'Put important words in real text, not inside images.', 'If your site is built with a JavaScript framework, turn on server rendering or pre-rendering.'],
    run: (c) => {
      const n = c.words;
      if (n < 80) return F(`Only ${plural(n, 'word')} arrive with the page before scripts run.`);
      if (n < 250) return W(`${n} words arrive with the page.`);
      return P(`${n} words arrive with the page.`);
    },
  },
  {
    id: 'sitemap', cat: 'search', weight: 3, effort: 'Quick',
    name: 'Sitemap', problem: 'We could not find a sitemap',
    why: 'A sitemap lists your pages so search engines can find them all, including new ones.',
    how: ['Most website builders create one at /sitemap.xml. If yours does not, install an SEO plugin.', 'Add its address to robots.txt.', 'Submit it once in Google Search Console, which is free.'],
    run: (c) => c.sitemap ? P(`Found at ${c.sitemap}`) : W('Nothing at /sitemap.xml, and robots.txt does not name one.', `Sitemap: ${c.origin}/sitemap.xml`),
  },
  {
    id: 'canonical', cat: 'search', weight: 2, effort: 'Quick',
    name: 'Preferred address', problem: 'The page does not name its preferred address',
    why: 'The same page can often be reached at several addresses. A canonical tag tells Google which one counts, so its ranking is not split.',
    how: ['Add one canonical tag in the head of each page, with that page\'s own full address.', 'SEO plugins and most builders can do this for you.'],
    run: (c) => {
      const href = c.$('link[rel~="canonical"]').attr('href');
      return href ? P(href) : W('No canonical tag was found.', `<link rel="canonical" href="${attr(c.url)}">`);
    },
  },
  {
    id: 'business-details', cat: 'search', weight: 4, effort: 'Quick',
    name: 'Business details for Google', problem: 'Your business details are not in a form Google can read',
    why: 'Structured data states your name, address, hours and phone in a format machines understand. It helps search engines connect your site to your business.',
    how: ['Fill in the snippet with your real details.', 'Paste it into the head of the homepage, or into the "custom code" box of your builder.', 'Check it with Google\'s free Rich Results Test.'],
    run: (c) => {
      const n = c.$('script[type="application/ld+json"]').length + c.$('[itemscope]').length;
      if (n) return P(`${plural(n, 'block')} of structured data found.`);
      const data = { '@context': 'https://schema.org', '@type': 'LocalBusiness', name: c.brand, url: c.origin, telephone: c.phone || '[phone]', address: { '@type': 'PostalAddress', streetAddress: '[street]', addressLocality: '[town]', postalCode: '[postcode]', addressCountry: '[country code]' }, openingHours: '[hours, for example Mo-Fr 09:00-17:00]' };
      return W('No structured data was found.', `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}\n</script>`);
    },
  },
  {
    id: 'https', cat: 'trust', weight: 10, effort: 'Quick',
    name: 'Secure connection', problem: 'Your site does not use a secure connection',
    why: 'Browsers mark pages without HTTPS as "Not secure". Visitors leave, and anything typed into a form can be read on the way.',
    how: ['Switch on the free SSL certificate in your hosting control panel.', 'Then redirect all http addresses to https.'],
    run: (c) => c.url.startsWith('https:') ? P('The page loads over HTTPS.') : F('The page loads over plain http.'),
  },
  {
    id: 'https-redirect', cat: 'trust', weight: 5, effort: 'Quick',
    name: 'Old http links go to the secure site', problem: 'The insecure version of your site is still open',
    why: 'If http:// does not forward to https://, some visitors still land on the version marked "Not secure".',
    how: ['Turn on "Force HTTPS" or "Always use HTTPS" at your host.', 'On Apache, add the snippet to .htaccess.'],
    run: (c) => {
      if (!c.url.startsWith('https:') || c.httpFinal == null) return NA('Could not be tested.');
      return c.httpFinal.startsWith('https:') ? P('http forwards to https.') : F('http:// opens without forwarding to https://.', 'RewriteEngine On\nRewriteCond %{HTTPS} off\nRewriteRule ^(.*)$ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]');
    },
  },
  {
    id: 'mixed-content', cat: 'trust', weight: 5, effort: 'Quick',
    name: 'No insecure files on the page', problem: 'Your secure page loads insecure files',
    why: 'Browsers block or warn about http:// files on an https:// page, so images, styles or features can silently break.',
    how: ['Change each listed address from http:// to https://.', 'If the other site has no https version, upload the file to your own site.'],
    run: (c) => {
      if (!c.url.startsWith('https:')) return NA('The page itself is not secure yet.');
      const bad = c.$('img[src^="http:"],script[src^="http:"],iframe[src^="http:"],source[src^="http:"],video[src^="http:"],link[rel~="stylesheet"][href^="http:"]').map((_, e) => c.$(e).attr('src') || c.$(e).attr('href')).get();
      return bad.length ? F(`${plural(bad.length, 'insecure file')}:\n${examples(bad)}`, examples(bad.map((b) => b.replace(/^http:/, 'https:')))) : P('Every file we saw loads securely.');
    },
  },
  {
    id: 'broken-links', cat: 'trust', weight: 6, effort: 'Quick',
    name: 'Links work', problem: 'Some links on your page are broken',
    why: 'A dead link sends a ready-to-buy visitor to an error page, and makes the business look unattended.',
    how: ['Correct or remove each link listed.', 'If a page moved, forward the old address to the new one (a 301 redirect).'],
    run: (c) => {
      if (!c.linksChecked) return NA('No internal links to test.');
      return c.broken.length ? F(`${c.broken.length} of ${c.linksChecked} tested links failed:\n${examples(c.broken)}`) : P(`${plural(c.linksChecked, 'link')} on your own site tested, all working.`);
    },
  },
  {
    id: 'security-headers', cat: 'trust', weight: 3, effort: 'Needs a developer',
    name: 'Protective headers', problem: 'Your server skips some standard protections',
    why: 'Three short settings tell browsers to insist on the secure version, not to guess file types, and not to let other sites wrap yours in a frame to trick people.',
    how: ['Send this section to whoever manages your hosting.', 'On Cloudflare, use Rules, then Transform Rules, to add response headers.', 'Test your site afterwards, especially if another site is meant to embed it.'],
    run: (c) => {
      const h = c.headers, miss = [];
      if (c.url.startsWith('https:') && !h['strict-transport-security']) miss.push('Strict-Transport-Security: max-age=31536000');
      if (!h['x-content-type-options']) miss.push('X-Content-Type-Options: nosniff');
      if (!h['x-frame-options'] && !/frame-ancestors/i.test(h['content-security-policy'] || '')) miss.push('X-Frame-Options: SAMEORIGIN');
      if (!miss.length) return P('All three are in place.');
      return W(`Missing: ${miss.map((m) => m.split(':')[0]).join(', ')}.`, miss.join('\n'));
    },
  },
  {
    id: 'response-time', cat: 'speed', weight: 6, effort: 'Some work',
    name: 'Server answers quickly', problem: 'Your server is slow to answer',
    why: 'Nothing can appear until the server answers. A slow start makes everything after it late, most of all on phones.',
    how: ['Turn on page caching at your host or with a caching plugin.', 'Put a free content network such as Cloudflare in front of the site.', 'If it stays slow, the hosting plan is probably overloaded.'],
    run: (c) => {
      const s = `${(c.ttfb / 1000).toFixed(2)} seconds until the first answer, measured once from our server.`;
      return c.ttfb > 1800 ? F(s) : c.ttfb > 800 ? W(s) : P(s);
    },
  },
  {
    id: 'compression', cat: 'speed', weight: 4, effort: 'Quick',
    name: 'Page is compressed', problem: 'Your page is sent uncompressed',
    why: 'Compression typically shrinks text files by more than half before sending. It is a server switch, and visitors only notice the speed.',
    how: ['Turn on gzip or Brotli in your hosting panel, or put Cloudflare in front.', 'On Apache, add the snippet to .htaccess.'],
    run: (c) => c.headers['content-encoding'] ? P(`Sent with ${c.headers['content-encoding']}.`) : c.bytes < 5000 ? NA('The page is too small for this to matter.') : F(`${Math.round(c.bytes / 1024)} KB of page code is sent with no compression.`, 'AddOutputFilterByType DEFLATE text/html text/css application/javascript application/json image/svg+xml'),
  },
  {
    id: 'page-weight', cat: 'speed', weight: 3, effort: 'Some work',
    name: 'Page code is a sensible size', problem: 'Your page code is very heavy',
    why: 'Phones must download and work through all of it before the page is usable.',
    how: ['Remove plugins, widgets and page sections you no longer use.', 'Move images pasted into the code ("data:" images) into normal files.'],
    run: (c) => {
      const kb = Math.round(c.bytes / 1024), s = `${kb} KB of page code before images.`;
      return kb > 1000 ? F(s) : kb > 400 ? W(s) : P(s);
    },
  },
  {
    id: 'blocking-scripts', cat: 'speed', weight: 4, effort: 'Needs a developer',
    name: 'Scripts do not hold up the page', problem: 'Scripts make visitors wait on a blank page',
    why: 'Scripts in the head without "defer" or "async" stop the page from drawing until each has downloaded and run.',
    how: ['Add "defer" to each script listed, then test the page.', 'Remove tracking or widget scripts you no longer use.'],
    run: (c) => {
      const b = c.$('head script[src]:not([defer]):not([async]):not([type="module"]):not([nomodule])').map((_, e) => c.$(e).attr('src')).get();
      if (!b.length) return P('No blocking scripts in the head.');
      return (b.length > 3 ? F : W)(`${plural(b.length, 'blocking script')}:\n${examples(b)}`, examples(b.map((s) => `<script defer src="${attr(s)}"></script>`)));
    },
  },
  {
    id: 'image-loading', cat: 'speed', weight: 3, effort: 'Quick',
    name: 'Images load sensibly', problem: 'Your images slow the page or make it jump',
    why: 'Images without a width and height make text jump as they load. Images far down the page can wait until someone scrolls to them.',
    how: ['Add width and height to each image tag.', 'Add loading="lazy" to images below the first screen, but not to the top one.'],
    run: (c) => {
      const im = c.$('img').toArray();
      if (!im.length) return NA('No images on the page.');
      const noSize = im.filter((e) => !(e.attribs.width && e.attribs.height)).length;
      const lazy = im.filter((e) => e.attribs.loading === 'lazy').length;
      const f = `${plural(im.length, 'image')}: ${noSize} without a set size, ${lazy} set to load late.`;
      return noSize > im.length / 2 || (im.length > 8 && !lazy) ? W(f, '<img src="photo.jpg" alt="What the photo shows" width="800" height="600" loading="lazy">') : P(f);
    },
  },
  {
    id: 'phone-layout', cat: 'speed', weight: 8, effort: 'Quick',
    name: 'Fits phone screens', problem: 'Your page is not set up for phones',
    why: 'Without a viewport setting, phones show a tiny shrunken desktop page. Google also judges your site by its phone version.',
    how: ['Add the snippet to the head of every page.', 'Then look at the site on your own phone. An older design may need a new theme.'],
    run: (c) => {
      const v = c.meta('viewport'), fix = '<meta name="viewport" content="width=device-width, initial-scale=1">';
      return !v ? F('No viewport setting was found.', fix) : /width\s*=\s*device-width/i.test(v) ? P(v) : W(`The setting is ${quote(v)}.`, fix);
    },
  },
  {
    id: 'easy-contact', cat: 'customers', weight: 8, effort: 'Quick',
    name: 'Easy to contact', problem: 'It is hard to see how to contact you',
    why: 'A visitor who is ready to buy looks for a phone number, an email or a contact link. If they do not find one quickly, they try the next business.',
    how: ['Put a phone number, email or "Contact" link at the top of every page.', 'Repeat it in the footer.'],
    run: (c) => {
      const ways = [];
      if (c.$('a[href^="tel:"]').length) ways.push('tap-to-call link');
      if (c.$('a[href^="mailto:"],a[href*="/cdn-cgi/l/email-protection"]').length) ways.push('email link');
      if (c.$('a').toArray().some((e) => /contact|get in touch|book|quote|appointment|kontakt|contacto/i.test(c.text(e) + ' ' + (e.attribs.href || '')))) ways.push('contact or booking link');
      if (c.$('form').toArray().some((e) => c.$(e).find('textarea,input[type="email"],input[type="tel"]').length)) ways.push('form');
      return ways.length ? P(`Found: ${ways.join(', ')}.`) : F('No phone link, email link, contact link or enquiry form was found.', '<a href="/contact">Contact us</a>');
    },
  },
  {
    id: 'tap-to-call', cat: 'customers', weight: 4, effort: 'Quick',
    name: 'Phone number can be tapped', problem: 'Phone visitors cannot tap your number to call',
    why: 'On a phone, a number that is plain text has to be copied or remembered. A link starts the call with one tap.',
    how: ['Turn the number into a link that starts with "tel:".', 'Use the international form, with no spaces, inside the link.'],
    run: (c) => c.$('a[href^="tel:"]').length ? P('A tap-to-call link was found.') : c.phone ? W(`${c.phone} appears as plain text.`, `<a href="tel:${c.phone.replace(/[^\d+]/g, '')}">${attr(c.phone)}</a>`) : NA('No phone number was recognised on the page.'),
  },
  {
    id: 'phone-matches', cat: 'customers', weight: 6, effort: 'Quick',
    name: 'Phone numbers match', problem: 'Your page shows one phone number but calls another',
    why: 'People expect to reach the number they see. If one of the two is old, some of your customers are calling nobody, and you never find out.',
    how: ['Decide which number you want customers to use.', 'Look everywhere it appears: the phone button, the WhatsApp button, the contact page, the bottom of the page, and any posters or pictures.', 'Change the others to match.', 'Tap each one on your own phone, and see which number comes up.'],
    run: (c) => {
      const links = c.$('a[href^="tel:" i]').toArray().map((e) => ({ to: linkedNumber(e.attribs.href), label: c.text(e) })).filter((l) => l.to);
      if (!links.length) return NA('There is no phone link to compare.');
      const link = (n) => `<a href="tel:${pretty(n).replace(/[^\d+]/g, '')}">${attr(n)}</a>`;
      // Only when the number behind the link is not written on it in any form.
      for (const l of links) {
        const says = isWritten(l.to, l.label) ? [] : phonesIn(l.label);
        if (says.length === 1 && says[0].raw.replace(/\D/g, '') === l.label.replace(/\D/g, '') && !same(says[0].raw, l.to)) return F(`The page says ${says[0].raw}, but tapping it calls ${pretty(l.to)}.`, link(says[0].raw));
      }
      const alts = c.$('img[alt]').map((_, e) => e.attribs.alt).get().join(' ');
      if (links.some((l) => isWritten(l.to, `${c.bodyText} ${alts}`))) return P('The number people see is the number they call.');
      const seen = phonesIn(c.bodyText).filter((p) => p.said && !links.some((l) => differentKinds(p.raw, l.to)));
      if (!seen.length) return P('The page shows no other number.');
      const chat = c.$('a[href*="wa.me/"],a[href*="whatsapp"]').map((_, e) => linkedNumber(e.attribs.href)).get().find((n) => n && !same(n, seen[0].raw));
      return W(`The phone button calls ${pretty(links[0].to)}, but the page shows ${seen[0].raw}.${chat ? ` The WhatsApp button goes to ${pretty(chat)}.` : ''} Check that both are right.`, '<a href="tel:[your number, with no spaces]">[your number]</a>\n<a href="https://wa.me/[your number, with no spaces and no +]">WhatsApp</a>');
    },
  },
  {
    id: 'share-preview', cat: 'customers', weight: 4, effort: 'Quick',
    name: 'Looks good when shared', problem: 'Shared links to your site look bare',
    why: 'When someone sends your website to a friend on WhatsApp or Facebook, a few hidden settings choose the picture and words that go with it. Without them, the friend sees a plain link or a random picture.',
    how: ['Make a picture 1200 pixels wide and 630 pixels high, and upload it to your website.', 'In your website builder, look for "Social image" or "Sharing" and choose the picture there.', 'If there is nothing like that, add the og:title, og:description and og:image tags to the head of the page.'],
    run: (c) => {
      const miss = ['og:title', 'og:description', 'og:image'].filter((p) => !c.meta(p));
      return miss.length ? (miss.length === 3 ? F : W)(`Shared links have ${miss.map((m) => ({ 'og:title': 'no title', 'og:description': 'no short text', 'og:image': 'no picture' })[m]).join(', ').replace(/, (?=[^,]*$)/, ' and ')}.`, [`<meta property="og:title" content="${attr(c.title || c.brand)}">`, `<meta property="og:description" content="${attr(c.meta('description') || '[One sentence about what you do]')}">`, `<meta property="og:image" content="${attr(c.origin)}/share.jpg">`, `<meta property="og:url" content="${attr(c.url)}">`].join('\n')) : P('The title, short text and picture are all set.');
    },
  },
  {
    id: 'site-icon', cat: 'customers', weight: 2, effort: 'Quick',
    name: 'Browser tab icon', problem: 'Your site has no tab icon',
    why: 'The small icon helps people find your tab again, and appears beside your name in Google results on phones.',
    how: ['Make a square version of your logo, at least 48 by 48 pixels.', 'Upload it as the "favicon" or "site icon" in your builder.'],
    run: (c) => c.$('link[rel~="icon"]').length || c.faviconOk ? P('An icon was found.') : W('No icon was found.', '<link rel="icon" href="/favicon.png">'),
  },
  {
    id: 'privacy-link', cat: 'customers', weight: 3, effort: 'Some work',
    name: 'Privacy policy link', problem: 'Your page has no link to a privacy policy',
    why: 'If you use forms, analytics or adverts, many countries expect you to say what you collect. Customers and ad platforms look for it too.',
    how: ['Write a short page that says what you collect, why, and how to ask for its removal.', 'Link to it in the footer and beside every form.', 'Ask a local professional what the law requires of you.'],
    run: (c) => c.$('a').toArray().some((e) => /privacy|policies|datenschutz|privacidad|confidentialit/i.test(c.text(e) + ' ' + (e.attribs.href || ''))) ? P('A privacy link was found.') : W('No privacy link was found on this page.', '<a href="/privacy">Privacy policy</a>'),
  },
  {
    id: 'filler-text', cat: 'customers', weight: 4, effort: 'Quick',
    name: 'No filler text left behind', problem: 'Filler text was left on your page',
    why: 'Website designs come with made-up text, often starting with "Lorem ipsum", to show where the real words go. A customer who sees it thinks nobody looks after the business.',
    how: ['Read the page slowly from top to bottom, on a phone and on a computer.', 'Replace each piece with a sentence or two of your own, or delete that part.', 'If you cannot see the text, search for it in your website builder. It may be hidden, and Google still reads it.'],
    run: (c) => {
      if (/lorem ipsum|filler text/i.test(`${c.title} ${c.$('h1').first().text()}`)) return NA('This page is about filler text.');
      const left = [];
      c.$('body *').each((_, e) => {
        const own = e.children.filter((n) => n.type === 'text').map((n) => n.data).join(' ');
        const m = own.match(FILLER);
        if (!m || c.$(e).closest('script,style,noscript,template,svg,pre,code,textarea,[hidden],[style*="display:none"],[style*="display: none"]').length) return;
        const t = c.text(e), found = t.search(FILLER), at = found <= 60 ? 0 : found - 40;
        const bit = (at ? '…' : '') + t.slice(at ? t.indexOf(' ', at) + 1 : 0, at + 120) + (t.length > at + 120 ? '…' : '');
        if (!left.includes(bit)) left.push(bit);
      });
      return left.length ? F(`Still on your page:\n${examples(left.map((t) => `"${t}"`), 3)}`) : P('No leftover filler text was found.');
    },
  },
  {
    id: 'fresh-year', cat: 'customers', weight: 2, effort: 'Quick',
    name: 'Copyright year is current', problem: 'Your footer shows an old year',
    why: 'An old year makes visitors wonder whether the business is still open.',
    how: ['Update the year in the footer, or remove it.'],
    run: (c) => {
      const m = [...c.bodyText.matchAll(/(?:©|\(c\)|copyright)\D{0,40}((?:19|20)\d\d)(?:\s*[-–—]\s*((?:19|20)\d\d))?/gi)].map((x) => +(x[2] || x[1]));
      if (!m.length) return NA('No copyright year on the page.');
      const y = Math.max(...m), now = new Date().getFullYear();
      return y >= now - 1 ? P(`Shows ${y}.`) : W(`Shows ${y}.`, `© ${now} ${c.brand}`);
    },
  },
  {
    id: 'image-descriptions', cat: 'access', weight: 5, effort: 'Quick',
    name: 'Images are described', problem: 'Some images have no description',
    why: 'Blind visitors hear the description instead of seeing the picture, and Google Images relies on it too.',
    how: ['Add a short alt text that says what each picture shows.', 'For pure decoration, use an empty alt="" so it is skipped.'],
    run: (c) => {
      const im = c.$('img').toArray();
      if (!im.length) return NA('No images on the page.');
      const bad = im.filter((e) => e.attribs.alt === undefined).map((e) => e.attribs.src || e.attribs['data-src'] || '(no address)').map((s) => s.slice(0, 120));
      return bad.length ? (bad.length > im.length / 3 ? F : W)(`${bad.length} of ${im.length} images have no alt text:\n${examples(bad)}`, `<img src="${attr(bad[0])}" alt="[What this picture shows]">`) : P(`All ${im.length} images are covered.`);
    },
  },
  {
    id: 'form-labels', cat: 'access', weight: 4, effort: 'Quick',
    name: 'Form boxes have labels', problem: 'Some form boxes have no label',
    why: 'Without a label, screen readers announce only "edit text". Grey hint text also disappears once someone starts typing.',
    how: ['Add a visible label to each box and connect it with "for" and "id".'],
    run: (c) => {
      const f = c.$('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="image"]):not([type="reset"]),select,textarea').toArray();
      if (!f.length) return NA('No form boxes on the page.');
      const labelled = new Set(c.$('label[for]').map((_, e) => c.$(e).attr('for')).get());
      const bad = f.filter((e) => !(e.attribs['aria-label'] || e.attribs['aria-labelledby'] || e.attribs.title || labelled.has(e.attribs.id) || c.$(e).closest('label').length));
      return bad.length ? F(`${bad.length} of ${plural(f.length, 'box').replace('boxs', 'boxes')} without a label:\n${examples(bad.map((e) => e.attribs.name || e.attribs.placeholder || e.attribs.type || e.tagName))}`, '<label for="email">Email</label>\n<input id="email" name="email" type="email">') : P('Every box has a label.');
    },
  },
  {
    id: 'named-links', cat: 'access', weight: 3, effort: 'Quick',
    name: 'Links and buttons have names', problem: 'Some links or buttons have no name',
    why: 'Icon-only links are silent for screen readers and voice control. A visitor hears "link" with no idea where it goes.',
    how: ['Add an aria-label that says what each icon link does.'],
    run: (c) => {
      const bad = c.$('a[href],button').toArray().filter((e) => {
        const n = c.$(e);
        return !(c.text(e) || e.attribs['aria-label'] || e.attribs['aria-labelledby'] || e.attribs.title || n.find('img[alt]:not([alt=""]),[aria-label],svg title').length || e.attribs['aria-hidden'] === 'true');
      });
      return bad.length ? W(`${bad.length} without a name:\n${examples(bad.map((e) => e.attribs.href || '(button)'))}`, `<a href="${attr(bad[0].attribs.href || '#')}" aria-label="[Where this goes]">…</a>`) : P('All links and buttons are named.');
    },
  },
  {
    id: 'page-language', cat: 'access', weight: 2, effort: 'Quick',
    name: 'Page language is set', problem: 'Your page does not say what language it is in',
    why: 'Screen readers use it to pick the right voice, and browsers use it to offer translation.',
    how: ['Add a lang attribute to the html tag, for example "en" for English.'],
    run: (c) => c.$('html').attr('lang') ? P(`Set to ${quote(c.$('html').attr('lang'))}.`) : W('No language is set.', '<html lang="en">'),
  },
  {
    id: 'zoom-allowed', cat: 'access', weight: 3, effort: 'Quick',
    name: 'Visitors can zoom in', problem: 'Your page stops people from zooming in',
    why: 'Many people pinch to read small text. Blocking it shuts them out.',
    how: ['Remove "user-scalable=no" and "maximum-scale=1" from the viewport setting.'],
    run: (c) => /user-scalable\s*=\s*(no|0)|maximum-scale\s*=\s*1(\.0*)?\s*(,|$)/i.test(c.meta('viewport')) ? F(`The setting is ${quote(c.meta('viewport'))}.`, '<meta name="viewport" content="width=device-width, initial-scale=1">') : P('Zooming is not blocked.'),
  },
];
export const CHECK_BY_ID = Object.fromEntries(CHECKS.map((c) => [c.id, c]));
