// RNCWEB
const tons={Preto:'#252321',Azul:'#8096a3',Grafite:'#65615d',Violeta:'#92809c',Verde:'#8a9d92',Bronze:'#b28c78'};
export function telefoneSVG(marca,cor='Grafite') {
 const cores=tons[cor]||tons.Grafite;
 const cameras={Apple:[[33,35],[47,51]],Samsung:[[36,33],[36,49],[36,65]],Motorola:[[36,35],[36,54]],Xiaomi:[[36,36],[54,36],[36,56]]}[marca]||[];
 return `<svg class="produto-arte" viewBox="0 0 180 180" aria-hidden="true"><g transform="rotate(-13 84 95)"><rect x="22" y="14" width="85" height="151" rx="14" fill="${cores}" stroke="#534d47"/>${marca==='Apple'||marca==='Xiaomi'?'<rect x="26" y="21" width="39" height="46" rx="10" fill="#ffffff40"/>':''}${cameras.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="7" fill="#161514" stroke="#c9c0b5" stroke-width="1.5"/><circle cx="${x-2}" cy="${y-2}" r="2" fill="#72838c"/>`).join('')}</g><g transform="rotate(8 105 95)"><rect x="70" y="24" width="84" height="146" rx="13" fill="#302824" stroke="#ad8974" stroke-width="2"/><path d="M73 110Q90 51 149 40Q115 69 73 143Z" fill="#94654c"/><path d="M77 153Q108 115 151 108Q109 127 89 165Z" fill="#60483b"/><circle cx="113" cy="31" r="2.5" fill="#080706"/></g></svg>`
}
export const seta='<span aria-hidden="true">⟶</span>';

