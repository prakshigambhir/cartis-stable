// Temporary product availability gate. Existing drafts and backend policies are unchanged.
function auctionComingSoon(){return '<section class="auction-coming-soon"><span class="auction-soon-label">Auction</span><h1>Coming soon</h1><p>A dedicated space to buy and sell horses is on its way.</p></section>'}
marketplace=auctionComingSoon;
listingDetail=auctionComingSoon;
horseSalesExperience=auctionComingSoon;
prepareAuction=chooseAuctionHorse=function(){location.hash='#marketplace';render()};
const auctionAvailableProfile=profile;
profile=function(id){return auctionAvailableProfile(id).replace(/<button[^>]*onclick="prepareAuction\([^\"]*"[^>]*>[\s\S]*?<\/button>/g,'')};
const auctionAvailableOverview=overview,auctionAvailableHorses=horses;
function removeAuctionShortcut(markup){return markup.replace(/<button class="ws-sale-shortcut"[\s\S]*?<\/button>/g,'')}
overview=function(){return removeAuctionShortcut(auctionAvailableOverview())};
horses=function(){return removeAuctionShortcut(auctionAvailableHorses())};
// Old buyer links also show availability, without loading a presentation or media.
publicSaleRoute=function(){if(!location.hash.startsWith('#sale/'))return false;document.body.classList.add('entry-mode');document.title='Auction · Coming soon · Carrot';$('#app').innerHTML=`<section class="public-sale-shell">${accountBrand()}${auctionComingSoon()}</section>`;return true};
const auctionAvailableRender=render;
render=function(){auctionAvailableRender();if(document.body.dataset.carrotSection==='auction'){$('#crumb').textContent='Auction';document.title='Auction · Coming soon · Carrot'}};
