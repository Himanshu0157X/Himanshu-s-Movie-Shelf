import { useEffect } from 'react';

function setMeta(tag, content) {
  let el = document.querySelector(`meta[property="${tag}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('property', tag);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setNameMeta(name, content) {
  let el = document.querySelector(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute('name', name);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export default function SEO({ title, description, image, url, type = 'article' }) {
  useEffect(() => {
    if (title) {
      document.title = `${title} — Himanshu's Movie Shelf`;
      setMeta('og:title', title);
      setNameMeta('twitter:title', title);
    }
    if (description) {
      setMeta('og:description', description);
      setMeta('description', description);
      setNameMeta('twitter:description', description);
    }
    if (image) {
      setMeta('og:image', image);
      setNameMeta('twitter:image', image);
    }
    if (url) {
      setMeta('og:url', url);
    }
    setMeta('og:type', type);
    setNameMeta('twitter:card', 'summary_large_image');
  }, [title, description, image, url, type]);
}