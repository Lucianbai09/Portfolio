/* Theme button: cycles light -> brown -> dark and remembers the choice
   (the inline script at the top of <body> in base.html restores it) */
document.querySelector('.theme-toggle').addEventListener('click', () => {
    const modes = ['', 'brown', 'dark'];
    const body = document.body.classList;
    const current = body.contains('dark') ? 'dark' : body.contains('brown') ? 'brown' : '';
    const next = modes[(modes.indexOf(current) + 1) % modes.length];
    body.remove('brown', 'dark');
    if (next) body.add(next);
    localStorage.setItem('theme', next);
});
