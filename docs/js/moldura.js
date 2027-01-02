/* LETHE — recusa funcionar dentro de outro site.
   Quem mostrasse o LETHE numa moldura podia pôr texto ou botões enganadores por cima.
   O alojamento não deixa enviar o cabeçalho que o impede, por isso é a página que se esconde. */
(function () {
  'use strict';

  if (window.top === window.self) return;
  document.documentElement.classList.add('em-moldura');
  const aviso = document.createElement('p');
  aviso.className = 'moldura';
  const a = document.createElement('a');
  a.href = location.href;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = 'Abrir o LETHE numa página própria / Open LETHE in its own page';
  aviso.append('Por segurança, o LETHE não funciona dentro de outro site. For safety, LETHE does not run inside another site. ', a);
  document.body.append(aviso);
})();
