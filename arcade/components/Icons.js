const icons = {
  arcade:<><path d="M5 7h14l3 10-2 2-5-4H9l-5 4-2-2z"/><path d="M7 9v5m-2-2.5h4M15 10h1m2 3h1"/></>,
  grid:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  trophy:<><path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 5 4m9-7h4v3a4 4 0 0 1-5 4m-4 2v5m-5 2h10"/></>,
  volume:<><path d="M3 9h4l5-4v14l-5-4H3zm13-1c3 2 3 6 0 8m3-11c5 4 5 10 0 14"/></>,
  muted:<><path d="M3 9h4l5-4v14l-5-4H3zm13 0 6 6m0-6-6 6"/></>,
  expand:<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>,
  mountain:<path d="m2 19 7-12 4 6 3-9 7 15zm5-9 2 3 2-3"/>,
  pin:<><path d="M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0z"/><circle cx="12" cy="10" r="2"/></>,
  bolt:<path d="m13 2-9 12h7l-1 8L21 9h-8z"/>,
  coin:<><path d="m8 2 8 0 5 5v10l-5 5H8l-5-5V7z"/><path d="M12 7v10"/></>,
  flag:<><path d="M5 21V3m0 1c5-4 9 4 15 0v10c-6 4-10-4-15 0"/></>,
  clock:<><circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/></>,
  keyboard:<><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 9h1m3 0h1m3 0h1m3 0h1M5 12h1m3 0h1m3 0h1m3 0h1M7 15h10"/></>,
  help:<><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3m0 2v1"/></>,
  close:<path d="m5 5 14 14m0-14L5 19"/>,
  pause:<path d="M8 4v16m8-16v16"/>,
  lock:<><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></>,
  check:<path d="m3 12 6 6L21 5"/>,
  star:<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"/>
};
export function Icon({name,size=18,...props}) {
 return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" {...props}>{icons[name]}</svg>;
}
export function BrandMark() {
 return <svg aria-hidden="true" width="40" height="35" viewBox="0 0 42 36" fill="currentColor"><path d="M19 2h10v5h-4v5H14V7h5zM9 14h12v5h-5v5H5v-5h4zM22 15h11v5h-4v5h-5v7H13v-5h5v-7h4zM33 6h7v6h-7zM1 27h7v5H1z"/></svg>;
}
export function PlayIcon(){return <svg aria-hidden="true" viewBox="0 0 16 16" width="17" height="17" fill="currentColor"><path d="M2 1h3v2h3v2h3v2h3v2h-3v2H8v2H5v2H2z"/></svg>}
