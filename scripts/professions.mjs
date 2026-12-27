import {huntHarvestReceipt} from "./hunting-rules.mjs";
import {stationArt} from "./station-art.mjs";
import {GATHERING,SEARCH_NAMES,EXPERT_NAMES,MANIFEST_NAMES,searchRank,searchRadius,gatheringSearchActions} from "./foraging-rules.mjs";
import {createForaging,installForagingHooks,expertForage,manifestTalent,manifestationUsed,spendGatherTurn} from "./foraging-runtime.mjs";
import {tokenPositionOnly} from "./refresh-scope.mjs";
import {characterLevelBand,professionTierRank,paceRecipe} from "./profession-rank-band.mjs";
import {bindAdvancementQuests,advancementXP,pendingAdvancementGate,advancementQuestRecords} from "./profession-advancement.mjs";
import {GIZZARD_BAIT_ID,gizzardBaitMaterial} from "./gizzard-bait.mjs";
import {isPotion,stackSize,inventoryStackKey,splitStackWrites,inventoryStackBusy,routeInventoryWrites,inventoryView,PACKED_KEY,bagsOpen,acquisitionPlan,isInventoryItem,fishingCatch,markFishingCatch,harvestedReward,markHarvestReward,queueOverflowEffect,sameInventoryStack,fishingInventory,requireResourceInventory,hasOverflow} from "./inventory-storage.mjs";
import {hitTravelObelisk,interactTravelObelisk} from "./quick-travel.mjs";
import {hitGuildObelisk,interactGuildObelisk} from "./guild-obelisk.mjs";
import {evaluateFishingRoll,postFishingRoll} from "./fishing-roll-chat.mjs";
import {applyFishingBobber} from "./fishing-consumables.mjs";
import {FISHING_BRANCHES,FISHING_GENERAL,FISHING_CAPSTONE,fishingSalvage,fishingTalentRank,fishingTalentRequirement,purchaseFishingRank} from "./fishing-talents.mjs";
import {encounterRole,rollHarvestCrystal,chooseProgressionReward} from "./progression-loot.mjs";
import {hitCraftingStation,stationOptions,chooseStationProfession,closeStationPicker} from "./station-interaction.mjs";
import {miningNodeMaterial,convertGemDeposit,MINING_BRANCHES,MINING_NEUTRALS,MINING_CAPSTONE,miningRank,miningTalentDescription,miningForkSpent,purchaseMiningRank,migrateMining,miningYield,miningXP,smeltingRefunds,smeltingQuantity} from "./mining-talents.mjs";
import {resolveLootBestiary,validateLootTable} from "./loot-bestiary.mjs";
import {resourceRecord,resourceUsed,receiptKey,writeResourceRecord,reserveRecord,completeRecord,sceneActors,migrateSceneUses,nodePeriod,fishingReservations,resourcePending,reserveFishingRecord,settleFishingRecord,createResourceQueue} from "./shared-resource-uses.mjs";
import {nodeDiscovered,discoveryObservers,installDiscoveryGMClicks,gmDiscoveryInspection} from "./resource-discovery.mjs";
import {installResourceMarkers,nodeRankVisible} from "./resource-markers.mjs";
import {migrateDefaultNodeArt} from "./resource-node-art.mjs";
import {editMiningNodes,sceneMiningNodes,createStationTile,editFishingNodes,sceneFishingNodes} from "./scene-crafting-tiles.mjs";
import {selectGatherNode,showGatheringRewards,rewardRow,installGatherClicks,gatheringRewardAnchor} from "./gathering-ui.mjs";
import {createCorpseLoot} from "./corpse-loot.mjs";
import {canDropItem} from "./ground-loot.mjs";
import {installRuneFX,playShatterRuneFX} from "./rune-fx.mjs";
import {shatterEffectData,activeShatterEffect,repairExistingShatterEffects} from "./shatter-effects.mjs";
import {resolveNativeLoot} from "./loot-variants.mjs";
import {withinLootRange,recipeDropTier} from "./corpse-loot-tables.mjs";
import {CAMPFIRE_WOOD,woodYield,isTinderbox,campfirePosition,isCampfireFuel,isWoodNode,incidentalFuelId} from "./campfire-placement.mjs";
import {allocateIngredientSlots,ingredientSlots,installIngredientSlotPicker} from "./ingredient-slots.mjs";
import {learnMaterialProperties,materialInfo,materialInfoHTML,materialPropertySummary,learnFirstMaterialProperty,isRawEdible} from "./material-knowledge.mjs";
import {rarityAttribute,itemRarity,RARITY_COLORS,nativeItemRarity,setNativeRarity,tierRank} from "./item-rarity-frame.mjs";
import {recoverCraftRarity} from "./craft-rarity-recovery.mjs";
import {installRecipeOutputTips} from "./recipe-output-tooltip.mjs";
import {applyWeaponRank,immersiveItemDescription} from "./crafted-weapon-rank.mjs";
import {damageFormula} from "./crafted-item-view.mjs";
import {materialIcon,professionBookIcon,runeIcon,recipeIcon,kitIcon,craftedIcon} from "./item-icons.mjs";
import {botanicalDC,botanicalYield,preserveBotanicalAttempt} from "./botanical-gathering.mjs";
import {HARVEST_BRANCHES,HARVEST_NEUTRALS,HARVEST_CAPSTONE,harvestRank,harvestTalentDescription,purchaseHarvestRank,forkSpent,harvestXP} from "./harvesting-talents.mjs";
import {applyInherentGear} from "./inherent-properties.mjs";
import {refinedMaterial} from "./refined-materials.mjs";
import {applyInherentMagic,enchantedStock,runePropertyKey} from "./inherent-magic.mjs";
import {gatheringDistance,gatheringAccess,nearbyHarvestNodes} from "./resource-access.mjs";
import {migrateHarvesting,legacyBotanyTalent,qualityEligible,recipeMinimum,materialLevel} from "./harvesting-foundation.mjs";
import {sceneBotanicalNodes,editBotanicalNodes} from "./botanical-editor.mjs";
import {registerWindow,windowViewport} from "./window-manager.mjs";
import {applyStartingTraining,redeemStartingTraining,BACKGROUND_TRAINING,backgroundId,backgroundXP,backgroundQuality} from "./background-training.mjs";
import {initializeHarvestPool,remainingHarvestRows,harvestAccess,startHarvestClaim,finishHarvestClaim,harvestLimit,harvestClaimKey,harvestReceipt,readHarvestClaims,recoverHarvestClaim} from "./harvest-claims.mjs";
import {npcDefeated,corpseParticipantToken} from "./npc-token-state.mjs";
import {enrichMaterial,MATERIAL_FAMILIES} from "./material-families.mjs";
import {openCatalogWindow} from "./material-catalog-window.mjs";
import {edibleProfile,edibleMaterial,ingredientBonusText} from "./edible-materials.mjs";
import {writeProfessionRows} from "./profession-pack-write.mjs";
import {persistProfessionFlags,sameProfessionState,sameSavedProfessionState} from "./profession-persistence.mjs";
import {professionStackKey} from "./profession-stacking.mjs";
import {recipeListRows,accessibleRecipeItems} from "./recipe-list-sort.mjs";
import {fishingTransactionState,fishingStateUnchanged,fishingRecoveryAction} from "./fishing-transaction.mjs";
import {craftSignature} from "./crafted-item-view.mjs";
import {normalizeCraftName,nameCraftProject} from "./craft-naming.mjs";
import {prepareCraftedConsumable} from "./crafted-consumables.mjs";
import {isMeal,eatMeal,registerMealHooks} from "./meal-effects.mjs";
import {craftDiscovery,backfillRecipeDiscoveries} from "./crafting-xp.mjs";
import {ACH_FLAG,BUILTINS,awardInto,qualifiesCraft} from "./system-cache-model.mjs";
import {bulkRules,bulkSeconds,bulkRoll,waitForBulk} from "./bulk-crafting.mjs";
import {raiseModuleWindow} from "./character-sheet.mjs";
import {cookingCosts,cookingQuality,cookingMeal,mealDescription,foodBaselineHP,cookingRank,cookingRankMap,purchaseCookingRank,cookingTalentDescription,tierSpent,migrateCooking,cookingOptions,primaryKey,supportingKeys,guaranteedCooking,cookingRefunds} from "./cooking-talents.mjs";
import {recipeSource,knowsRecipe,grantStarterRecipes,sourceLabel} from "./recipe-knowledge.mjs";
import {challengeDifficulty,qualityRoll,runCraftChallenge,runMealInteraction,revealCraftResult,rarityIndex,NATIVE_TIERS} from "./crafting-challenge.mjs";
import {normalizeProfessionItem as normalizePackData,professionItemPatch,findNativeItem,projectProfessionItem} from "./profession-pack-compat.mjs";
import {RETIRED,OLD_RECIPES,RUNES,runeMaterialId,outputCategory,runeEligible,imbueCraftedOutput,migrateProfessionState,runeCapacity,validateRuneSet} from "./runes.mjs";
import {STATION_TYPES,KIT_TYPES,UNIVERSAL_KIT,distanceBetween,matchingStation,sameStation,craftingAccess,sameCraftingAccess} from "./crafting-stations.mjs";
import {sourceMaterial,readCreature,tierIndex,ingredientMatches,ingredientLabel,MATERIAL_TIERS} from "./material-origins.mjs";
import {resolveHarvestRolls,harvestStats} from "./harvesting-rules.mjs";
import {BESTIARY_SETTING,creatureKey,resolveBestiary,bestiaryRows,scanBestiary,validateBestiaryProfile} from "./harvest-bestiary.mjs";
import {openHarvestBestiary} from "./harvest-bestiary-window.mjs";
import {thresholdsFor,professionTitle,normalizeProfessionXP,rankOf,pointsOf,talentReady,talentId,advancedCraftQuality,specialtyRefunds,extraStock,PROFESSIONS,MATERIALS,PROFILES,RECIPES,FISH_TABLES,CONTRACTS} from "./profession-data.mjs";
import {buildFishingAscensions,crystalData,ioFishingCrystals,syncPurchasedFishingCrystals} from "./fishing-ascensions.mjs";
import {ioTable,fishingPrompt,availableStyles,resolveIOFishing,caughtItem,fishingStepDialog,fishingResultDialog} from "./io-fishing.mjs";
import {learnFishEncounter,fishKnowledge} from "./fishing-knowledge.mjs";
import {waitForBite,usesFishingBait} from "./fishing-wait.mjs";
import {spawnCombatCatch,combatCatchPrice,normalCombatCatch,chooseCombatCatch,beginCombatCatchPause} from "./fishing-combat.mjs";
import {bossSpawnKey} from "./leviathan-pools.mjs";
import {hasRequiredTackle} from "./fishing-location.mjs";
import {tackleBoxData,tackleBoxName,fishingGear,fishingTackle,fishingSpecialRod,fishingLoadout,resolveFishingLoadout,fishingBait,fishingGearRecipes,purchasedGearData,artificialFlyItems,tinkerBaitItems,spendFishingBait} from "./fishing-equipment.mjs";
import {fishingRodKey} from "./fishing-rod-art.mjs";
import {FISHING_TRAINING,migrateFishing,trainingOffer,trainingRank,fishingXP,fishingTalentBonus,fishingTableBonus} from "./fishing-progression.mjs";
import {configureProfessionTrainer,trainerConfig,trainerInRange,trainerOffers,hitProfessionTrainer,trainerWindow} from "./profession-trainers.mjs";
import {artisanOffers,mentorshipXP} from "./artisan-services.mjs";
import {hitShop,openShop,resolveShopAction} from "./shops.mjs";
import {hitPuzzle,openPuzzle,resolvePuzzleAction} from "./puzzles.mjs";
import {changeWallet} from "./shop-economy.mjs";
import {enchantedStyle} from "./enchanted-fishing-style.mjs";
import {beginFishingFX,fishingFX,installFishingFX,finishFishingRetrieval,fishingBiteCue} from "./fishing-fx.mjs";
import {fishingJunkPlan,salvageMaterialPrice} from "./fishing-salvage.mjs";
import {fishPreparation,fishPreparationRewards} from "./fish-preparation.mjs";
import {exportFishCatalog} from "./fish-catalog-export.mjs";
import {fishArtwork,repairFishArtwork} from "./fish-artwork.mjs";
const ID="the-system", KEY="professions", CFG="professionConfig", SPOTS="professionSpots";
const copy=x=>foundry.utils.deepClone(x),esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=x=>String(x??"").toLowerCase().replace(/[^a-z0-9]/g,"");
const now=()=>Number(game.time.worldTime??0);
const day=()=>Math.floor(now()/86400);
const rarity={common:"common",uncommon:"uncommon",rare:"rare",epic:"veryRare",legendary:"legendary",mythic:"artifact"};
const locks=new Set(),windows=new Map(),itemCache=new Map();
const defaults=()=>({professions:PROFESSIONS,materials:MATERIALS,profiles:PROFILES,recipes:{...RECIPES,...(game.modules.get("io-wsd-fishing")?.active?Object.fromEntries(Object.entries(fishingGearRecipes()).map(([id,r])=>[id,{...paceRecipe(r),specialty:2}])):{})},fishTables:FISH_TABLES,contracts:CONTRACTS,craftLimit:2});
let catalogCache;
export function catalog(){if(catalogCache)return catalogCache;const o=game.settings.get(ID,CFG)??{},d=defaults(),c={...d,...o,...Object.fromEntries(["professions","materials","profiles","recipes","fishTables","contracts"].map(k=>[k,{...d[k],...o[k]}]))};for(const k of RETIRED)delete c.professions[k];c.professions.enchanting=d.professions.enchanting;for(const k of ["blacksmithing","alchemy","tailoring","archaeology"])c.professions[k]=d.professions[k];c.professions.harvesting=d.professions.harvesting;c.professions.mining=d.professions.mining;c.professions.cooking=d.professions.cooking;c.professions.fishing=d.professions.fishing;c.professions.leatherworking=d.professions.leatherworking;for(const [k,r] of Object.entries(c.recipes)){if(OLD_RECIPES.has(k)||RETIRED.has(r.profession)&&r.profession!=="jewelcrafting")delete c.recipes[k];else if(r.profession==="jewelcrafting")c.recipes[k]={...r,profession:"enchanting"};}for(const [k,r] of Object.entries(d.recipes))if(r.progressionVersion===1||k.startsWith("create-rune-")||k.startsWith("cut-")||k.startsWith("refine-")||k.startsWith("cure-")||k==="weave-cloth"||k.startsWith("weave-cloth-")||k==="spin-thread"||k.startsWith("inventory-bag-")||k.startsWith("fishing-gear-")||k.startsWith("potion-belt-")||r.armorTrade||r.runeStructure||r.profession==="cooking"||r.profession==="mining")c.recipes[k]=r;for(const [k,r] of Object.entries(d.recipes))if(Object.keys(r.ingredients).some(x=>x.startsWith("tag:dragon-")))c.recipes[k]=r;for(const [k,m] of Object.entries(d.materials))if(m.tags.includes("campfire-fuel")||m.tags.includes("woven-textile")||m.rune||m.tags.includes("forge-metal")||m.tags.includes("cured-leather")||m.tags.includes("armor-component")||k.startsWith("rawjewel-")||k.startsWith("jewel-")||k.startsWith("ore-")||k==="gem"||k==="silver-ingot")c.materials[k]=m;for(const [k,v] of Object.entries(c.contracts))if(RETIRED.has(v.profession))delete c.contracts[k];c.materials[GIZZARD_BAIT_ID]=gizzardBaitMaterial();for(const [k,m] of Object.entries(c.materials))c.materials[k]={...m,img:materialIcon(k,m)};for(const [k,r] of Object.entries(c.recipes))if(r.output)c.recipes[k]={...r,output:{...r.output,img:r.output.material?materialIcon(r.output.material,c.materials[r.output.material]):craftedIcon(r,r.output)}};return catalogCache=c;}
export function professionState(a){const s=copy(a.getFlag(ID,KEY)??{});const result={learned:{},discoveries:{},recipes:{},projects:[],claims:{},fishLog:{},contracts:{},...s};if(Object.hasOwn(result,"restCraft"))result.restCraft=null;result.learned??={};result.learned.harvesting??=entry();for(const project of result.projects??[])project.ready=Math.min(Number(project.ready)||now(),now());const recipes=catalog().recipes;const state=migrateHarvesting(backfillRecipeDiscoveries(grantStarterRecipes(migrateMining(migrateCooking(migrateProfessionState(result)),recipes),recipes),recipes));for(const record of Object.values(state.learned))if(record&&typeof record==="object")record.xp=normalizeProfessionXP(record.xp);return bindAdvancementQuests(migrateFishing(state),advancementQuestRecords(a));}
const entry=()=>({xp:0,talents:{},crafted:{},gathered:{}});
const has=(s,k,t)=>!!s.learned[k]?.talents?.[t];
const positive=(x,max=10000)=>{const n=Number(x);if(!Number.isSafeInteger(n)||n<1||n>max)throw Error("Enter a positive whole number (maximum "+max+").");return n;};
function ensure(a){if(!a?.isOwner||a.type!=="character")throw Error("An owned character is required.");}
function gm(){if(!game.user.isGM)throw Error("GM only.");}
function earned(s,k,n,level){const p=s.learned[k];if(!p)return 0;p.xp=normalizeProfessionXP(p.xp);if(level!=null){const gap=Math.max(0,rankOf(p.xp,k)-Number(level));n=Math.max(1,Math.round(n/(1+gap/8)));}return advancementXP(s,k,backgroundXP(s,k,n));}
function announcement(a,title,detail){return ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:"<h3>"+esc(title)+"</h3><p>"+esc(detail)+"</p>"});}
async function atomic(a,fn,{fishing=false}={}){ensure(a);if(inventoryStackBusy(a))throw Error("Inventory stacks are being organized. Retry in a moment.");if(locks.has(a.uuid))throw Error("A profession operation is already running.");locks.add(a.uuid);try{
 const locations=inventoryView(a);
 const original=fishing?copy(fishingTransactionState(a)):JSON.stringify(a.toObject()),raw=copy(a.getFlag(ID,KEY)??{}),s=professionState(a),items=(fishing?fishingInventory(a):accessibleRecipeItems(a.items,locations.where,PACKED_KEY,bagsOpen(a))).map(i=>i.toObject()),creates=[],deletes=new Set(),updates=new Map();
 let shopReceipt=null,tempHP=null;const currencyDelta={};const tx={s,items,creates,achievementRecords:null,setAchievementRecords(records){this.achievementRecords=records;},grantTempHP(n){tempHP=Math.max(Number(a.system.attributes.hp.temp)||0,Number(tempHP)||0,Number(n)||0);},shopMoney(n){const before=Object.fromEntries(["cp","sp","ep","gp","pp"].map(k=>[k,Number(a.system.currency?.[k]??0)+(currencyDelta[k]??0)])),after=changeWallet(before,n);for(const k of Object.keys(after))currencyDelta[k]=after[k]-Number(a.system.currency?.[k]??0);},shopReceipt(id){shopReceipt=id;},payGold(n){if(!Number.isSafeInteger(n)||n<1||Number(a.system.currency?.gp??0)+(currencyDelta.gp??0)<n)throw Error("Not enough gold pieces.");currencyDelta.gp=(currencyDelta.gp??0)-n;},credit(k,n){if(!["cp","sp","ep","gp","pp"].includes(k)||!Number.isSafeInteger(n)||n<1)throw Error("Invalid coin reward.");currencyDelta[k]=(currencyDelta[k]??0)+n;},add(d,q=1){
 const data=tackleBoxData(copy(d));if(tx.catchProfession==="fishing")markFishingCatch(data);else if(tx.catchProfession==="harvesting")markHarvestReward(data);
  // Reserve already-owned items and earlier rewards in this transaction.
 const existingRows=Array.from(a.items??[]).filter(i=>!deletes.has(i.id)).map(i=>updates.get(i.id)??items.find(row=>row._id===i.id)??i.toObject());
 const pendingRows=creates.map((row,n)=>({...row,_id:"pending-"+n,id:undefined}));
 const live=inventoryView({items:[...existingRows,...pendingRows],system:a.system,flags:a.flags,getFlag:(m,k)=>a.getFlag(m,k)});
 const candidates=[...items.filter(i=>!deletes.has(i._id)),...pendingRows];
 const same=i=>sameInventoryStack(i,data);
 const merge=(existing,n)=>{
  existing.system.quantity=Number(existing.system.quantity??0)+n;
  if(salvageMaterialPrice(data.flags?.[ID]?.material)&&Number(existing.system.price?.value??0)===0&&Number(data.system.price?.value)>0)existing.system.price=copy(data.system.price);
  if(data.flags?.[ID]?.materialDefinition?.origin){existing.name=data.name;setNativeRarity(existing.system,nativeItemRarity(data.system));existing.system.description=data.system.description;existing.flags[ID].materialDefinition=copy(data.flags[ID].materialDefinition);}
 };
 if(!isInventoryItem(data)){const row=copy(data);row.system??={};row.system.quantity=q;delete row._id;creates.push(row);return;}
 const plan=acquisitionPlan(live,data,q,candidates,same,{preparedOnly:fishing||tx.catchProfession==="fishing"});
 for(const {row,quantity} of plan.merges){
  const pendingIndex=pendingRows.indexOf(row);
  if(pendingIndex>=0)merge(creates[pendingIndex],quantity);
  else{merge(row,quantity);updates.set(row._id,row);}
 }
 for(const {location,quantity} of plan.creates){const row=copy(data);row.system??={};row.system.quantity=quantity;delete row._id;delete row.id;row.flags??={};row.flags[ID]??={};delete row.flags[ID].inventoryBagEquipped;delete row.flags[ID].inventoryBagSlot;delete row.flags[ID].inventoryBaseBackpack;row.flags[ID].inventoryLocation=location;creates.push(row);}
},touch(i){if(deletes.has(i._id))throw Error("Item unavailable.");updates.set(i._id,i);},take(i,q){if(deletes.has(i._id)||Number(i.system.quantity??0)<q)throw Error("Materials changed.");i.system.quantity-=q;if(i.system.quantity===0){deletes.add(i._id);updates.delete(i._id);}else updates.set(i._id,i);}};
 const value=await fn(tx);if(creates.length||updates.size){splitStackWrites(creates,updates,deletes);routeInventoryWrites(a,creates,updates,deletes);}if(fishing?!fishingStateUnchanged(original,a):JSON.stringify(a.toObject())!==original)throw Error(fishing?"Fishing supplies, profession data or fishing stats changed. Cast again.":"Character changed during the operation. Retry.");
 // State-only operations should not rewrite the entire actor or inventory.
 if(tx.achievementRecords===null&&!shopReceipt&&tempHP===null&&!creates.length&&!updates.size&&!deletes.size&&!Object.keys(currencyDelta).length){await persistProfessionFlags(a,ID,KEY,raw,s);return value;}
 // Inventory operations send a complete actor snapshot, not a partial flags object.
 const d=a.toObject();delete d.items;d.flags??={};d.flags[ID]??={};d.flags[ID][KEY]=s;if(tx.achievementRecords!==null)d.flags[ID][ACH_FLAG]=tx.achievementRecords;if(tempHP!==null)d.system.attributes.hp.temp=tempHP;if(shopReceipt){d.flags[ID].shopReceipts??={};d.flags[ID].shopReceipts[shopReceipt]=true;}if(Object.keys(currencyDelta).length){d.system.currency??={};for(const [k,n] of Object.entries(currencyDelta))d.system.currency[k]=Number(d.system.currency[k]??0)+n;}
 const craftChecks=creates.filter(row=>row.flags?.[ID]?.craftRarity).map(row=>{const key=foundry.utils.randomID();row.flags[ID].craftWriteId=key;return {key,name:row.name,tier:row.flags[ID].craftRarity};});
 if(fishing&&activeFishingActors.has(a.uuid))fishingWritesAttempted.add(a.uuid);
  await a.performBulkUpdate({actor:d,create:creates,item:[...updates.values()],delete:[...deletes]},{updateOptions:{diff:false,recursive:false,tsStackNormalization:true}});
 for(const check of craftChecks){const item=a.items.find(i=>i.getFlag(ID,"craftWriteId")===check.key);if(!item){console.warn(ID,"Crafted item not found after save",check);ui.notifications.warn("Could not verify "+check.name+" after crafting. Inspect the inventory before retrying.");continue;}if(nativeItemRarity(item.system)!==check.tier){try{await item.update({"system.rarities":[check.tier]});if(nativeItemRarity(item.system)!==check.tier)throw Error("Rarity did not persist");}catch(error){console.error(ID,"Craft rarity verification failed",check,error);ui.notifications.warn("Could not save the correct rarity for "+check.name+". Ask the GM to inspect it.");}}}
 for(const k of Object.keys(currencyDelta))if(Number(a.system.currency?.[k])!==Number(d.system.currency[k]))throw Error("Coin transfer could not be verified. Ask the GM to inspect the character.");
 if(tx.achievementRecords!==null&&!sameSavedProfessionState(a.getFlag(ID,ACH_FLAG)??{},tx.achievementRecords))throw Error("Achievement record could not be verified. Inspect the actor before retrying.");
 const actual=a.getFlag(ID,KEY)??{};
 if(!sameSavedProfessionState(actual,s)){console.error(ID,"Profession state verification mismatch",{actor:a.uuid,fields:[...new Set([...Object.keys(actual),...Object.keys(s)])].filter(k=>!sameSavedProfessionState({[k]:actual[k]},{[k]:s[k]}))});throw Error("Craft or profession data did not save as expected. Inspect the actor before retrying.");}
 return value;
 }finally{locks.delete(a.uuid);queueOverflowEffect(a);}}
export function cacheInventoryTransaction(a,fn){return atomic(a,fn);}
function materialDefinition(item,mats=catalog().materials){const flags=item?.flags?.[ID]??{},id=flags.material;if(!id)return null;const custom=flags.materialDefinition,base=mats[id]??mats[custom?.baseId];return enrichMaterial(edibleMaterial(custom&&base?{...custom,tags:[...new Set([...(custom.tags??[]),...(base.tags??[])])]}:custom??base));}
function knownMaterials(a=null){
 const mats={...catalog().materials},owned={},missing=new Set();
 for(const actor of (a?[a]:game.actors??[])){
  for(const [key,m] of Object.entries(actor.getFlag(ID,KEY)?.discoveries??{}))if(m&&typeof m==="object"&&key.startsWith("harvesting:"))owned[key.slice(11)]=m;
  for(const item of actor.items??[]){const id=item.getFlag(ID,"material"),m=item.getFlag(ID,"materialDefinition");if(!id)continue;if(m)owned[id]=m;else if(a)missing.add(id);}
 }
 if(a)for(const id of missing)if(owned[id]||mats[id])missing.delete(id);
 if(!a||missing.size)for(const scene of game.scenes??[]){
  for(const n of sceneBotanicalNodes(scene,{includeHidden:game.user.isGM}))if(!a||missing.has(n.material)){mats[n.material]=n.definition;missing.delete(n.material);}
  if(a&&!missing.size)break;
 }
 return Object.assign(mats,owned);
}
export function materialData(id,definition=null){const m=enrichMaterial(edibleMaterial(definition??catalog().materials[id]??knownMaterials()[id]));if(!m)throw Error("Unknown material: "+id);const info=materialPresentation(id,m,null);return {name:m.name,type:"loot",img:materialIcon(id,m),system:{quantity:1,source:{rules:"2014"},rarity:rarity[m.rarity]??"common",...(salvageMaterialPrice(id)?{price:salvageMaterialPrice(id)}:{}),description:{value:materialInfoHTML(info,{heading:false})}},flags:{[ID]:{material:id,materialDefinition:copy({...m,img:materialIcon(id,m)})}}};}
function grantMaterial(tx,id,q,definition=null){tx.add(materialData(id,definition),positive(q));}
function materialCounts(items){const counts=new Map();for(const i of items){const id=i.flags?.[ID]?.material;if(id)counts.set(id,(counts.get(id)??0)+Number(i.system.quantity??0));}return counts;}
function discover(s,k,id,definition=null){const key=k+":"+id;if(s.discoveries[key])return 0;s.discoveries[key]=definition?copy(definition):true;return earned(s,k,backgroundId(s)==="scholar"?12:10);}
function learnInto(s,k,{ignoreCraftLimit=false}={}){const d=catalog().professions[k];if(!d)throw Error("Unknown profession.");if(s.learned[k])throw Error("Already learned.");if(!ignoreCraftLimit&&d.category==="craft"&&Object.keys(s.learned).filter(x=>catalog().professions[x]?.category==="craft").length>=catalog().craftLimit)throw Error("Crafting profession limit reached.");s.learned[k]=entry();redeemStartingTraining(s,k);if(k==="cooking")migrateCooking(s);grantStarterRecipes(s,catalog().recipes);}

// Only called for a new draft actor. No retroactive grant or respec re-grant.
export async function initializeBackgroundTraining(a,id,kit=null){
 ensure(a);if(!a.getFlag(ID,"draft"))throw Error("Background training can only be initialized for a new character.");
 const rule=BACKGROUND_TRAINING[id];if(!rule)throw Error("Unknown background training.");
 if((rule.kit||rule.choice)&&(!KIT_TYPES.includes(kit)||!catalog().professions[kit]))throw Error("Choose an available Artisan's Kit.");
 if(locks.has(a.uuid))throw Error("A profession operation is already running.");locks.add(a.uuid);
 try{
  const raw=copy(a.getFlag(ID,KEY)??{}),state=professionState(a);
  if(state.backgroundTraining?.id&&state.backgroundTraining.id!==id)throw Error("A different background has already been initialized.");
  applyStartingTraining(state,id,kit,entry);grantStarterRecipes(state,catalog().recipes);
  await persistProfessionFlags(a,ID,KEY,raw,state);
  if(rule.kit&&!a.items.some(i=>i.getFlag(ID,"backgroundKit")===id)){
   const data=kitData(state.backgroundTraining.kit);data.flags[ID].backgroundKit=id;
   const [item]=await a.createEmbeddedDocuments("Item",[data]);if(!item)throw Error("Starting Artisan's Kit could not be created.");
  }
  return state.backgroundTraining;
 }finally{locks.delete(a.uuid);}
}

// Only explicit GM training bypasses the cap; trainer purchases and books use the default validation.
export async function learnProfession(a,k){gm();return atomic(a,({s})=>learnInto(s,k,{ignoreCraftLimit:true}));}
export function maxProfessionState(s,c){
 s.learned??={};s.recipes??={};
 for(const k of Object.keys(c.professions)){
  const record=s.learned[k]??=entry();record.xp=thresholdsFor(k).at(-1);
 }
 for(const [id,r] of Object.entries(c.recipes))if(c.professions[r.profession])s.recipes[id]=true;
 // A testing actor may craft learned talent-gated recipes without allocating
 // talent points or breaking mutually exclusive talent branches.
 s.gmAllRecipes=true;
 return s;
}
export async function maxProfessions(a){
 gm();ensure(a);if(a.getFlag(ID,"draft"))throw Error("Select a completed character.");
 if(locks.has(a.uuid))throw Error("A profession operation is already running.");locks.add(a.uuid);
 try{
  const raw=copy(a.getFlag(ID,KEY)??{}),c=catalog(),s=maxProfessionState(professionState(a),c);
  await persistProfessionFlags(a,ID,KEY,raw,s);
  const saved=professionState(a);
  if(Object.keys(c.professions).some(k=>saved.learned[k]?.xp!==thresholdsFor(k).at(-1))||Object.keys(c.recipes).some(id=>c.professions[c.recipes[id].profession]&&!saved.recipes[id])||!saved.gmAllRecipes)throw Error("Profession boost verification failed. Inspect the character before retrying.");
  return {professions:Object.keys(c.professions).length,recipes:Object.values(c.recipes).filter(r=>c.professions[r.profession]).length};
 }finally{locks.delete(a.uuid);}
}
export async function useProfessionBook(item){const a=item?.actor,payload=item?.getFlag(ID,"consumable");ensure(a);if(!["profession","recipe"].includes(payload?.kind))throw Error("Invalid profession book.");const c=catalog(),label=payload.kind==="profession"?c.professions[payload.profession]?.name:c.recipes[payload.recipe]?.name;if(!label)throw Error("This book refers to missing profession content.");if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Learn "+label},content:"<p>Consume "+esc(item.name)+" to learn "+esc(label)+"?</p>"}))return;return atomic(a,tx=>{const source=tx.items.find(i=>i._id===item.id);if(!source)throw Error("Book is no longer available.");if(payload.kind==="profession")learnInto(tx.s,payload.profession);else{const r=catalog().recipes[payload.recipe];if(!r||!tx.s.learned[r.profession])throw Error("Learn "+(c.professions[r?.profession]?.name??"the profession")+" first.");if(knowsRecipe(tx.s,payload.recipe,r))throw Error("Recipe already learned.");tx.s.recipes[payload.recipe]=true;}tx.take(source,1);});}
// Isolated flags-only update, with independent integer ranks.
async function editTalentFlags(a,edit){
 ensure(a);if(locks.has(a.uuid))throw Error("A profession operation is already running.");locks.add(a.uuid);
 try{
  const raw=copy(a.getFlag(ID,KEY)??{}),s=professionState(a);const change=edit(s);
  await persistProfessionFlags(a,ID,KEY,raw,s);
  return change.talents;
 }finally{locks.delete(a.uuid);}
}
export async function buyProfessionTalent(a,k,t){
 return editTalentFlags(a,s=>{const p=s.learned[k],d=catalog().professions[k];if(!p||!d||!talentReady(p,d,t))throw Error("Talent prerequisites not met.");
  const before=k==="cooking"?cookingRankMap(p):{...p.talents};
  const talents=k==="cooking"?purchaseCookingRank(p,t,rankOf(p.xp,k)):k==="harvesting"?purchaseHarvestRank(p,t,rankOf(p.xp,k)):k==="mining"?purchaseMiningRank(p,t,rankOf(p.xp,k)):k==="fishing"?purchaseFishingRank(p,t,rankOf(p.xp,k)):{...before,[t]:Math.max(0,Number(before[t])||0)+1};
  if(Object.keys(talents).some(key=>key!==t&&Number(talents[key])!==Number(before[key]??0)))throw Error("Unexpected talent assignment.");
  p.talents=talents;return {profession:k,talents};
 });
}
export async function resetCookingTalents(a){
 gm();if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Reset Cooking Talents"},content:"<p>Refund all Cooking talent points for this character? Experience, recipes and discoveries are retained.</p>"}))return;
 return editTalentFlags(a,s=>{const p=s.learned.cooking;if(!p)throw Error("Cooking is not learned.");const talents=cookingRankMap({talents:{}});p.talents=talents;return {profession:"cooking",talents};});
}
// XP edits must never depend on the inventory bulk-update pipeline.
async function editProfessionXP(a,k,amount,absolute=false){
 gm();ensure(a);if(locks.has(a.uuid))throw Error("A profession operation is already running.");locks.add(a.uuid);
 try{
  const raw=copy(a.getFlag(ID,KEY)??{}),s=professionState(a),record=s.learned[k];if(!record||!Object.prototype.hasOwnProperty.call(catalog().professions,k))throw Error("Learn the profession first.");
  const before=normalizeProfessionXP(record.xp);
  const requested=absolute?amount:normalizeProfessionXP(before+amount);
  if(requested<before)record.xp=requested;else advancementXP(s,k,requested-before);
  const next=record.xp;
  await persistProfessionFlags(a,ID,KEY,raw,s);
  return absolute?next:next-before;
 }finally{locks.delete(a.uuid);}
}
export async function awardProfessionXP(a,k,xp){return editProfessionXP(a,k,positive(xp));}
export async function setProfessionXP(a,k,xp){
 if(xp==null||typeof xp==="boolean"||String(xp).trim()===""||!Number.isSafeInteger(Number(xp))||Number(xp)<0)throw Error("Enter a nonnegative whole number.");
 return editProfessionXP(a,k,Number(xp),true);
}
export async function teachRecipe(a,id){gm();return atomic(a,({s})=>{const r=catalog().recipes[id];if(!r)throw Error("Unknown recipe.");if(!s.learned[r.profession])throw Error("Learn the profession first.");if(!knowsRecipe(s,id,r)){s.recipes[id]=true;}});}
export async function giveMaterial(a,id,q,definition=null){gm();const m=definition??catalog().materials[id]??(await fullMaterialCatalog())[id];if(!m)throw Error("Unknown material: "+id);return atomic(a,tx=>grantMaterial(tx,id,q,m));}
function recipeReason(s,id,r){const p=s.learned[r.profession];if(!p)return "Learn "+catalog().professions[r.profession]?.name+" first";if(rankOf(p.xp,r.profession)<r.rank)return "Requires rank "+r.rank;if(r.talent&&!p.talents[r.talent]&&!s.gmAllRecipes)return "Required talent not unlocked";if(!knowsRecipe(s,id,r))return "Recipe not learned";return "";}
function recipeCost(s,r,id,q){if(r.profession==="cooking")return Number(cookingCosts(s,r,catalog().materials)[id])*q;let cost=Number(r.ingredients[id]);const tags=catalog().materials[id]?.tags??[];if(r.profession==="blacksmithing"&&has(s,r.profession,"2-0")&&tags.includes("metal")&&catalog().materials[id]?.rarity==="common")cost=Math.ceil(cost*.8);if(r.profession==="alchemy"&&has(s,r.profession,"2-2")&&tags.includes("reagent")&&catalog().materials[id]?.rarity==="common")cost=Math.ceil(cost*.8);return cost*q;}
function ingredientCosts(s,r,options={}){const mats=catalog().materials;return r.profession==="cooking"?cookingCosts(s,r,mats,options):Object.fromEntries(Object.keys(r.ingredients).map(k=>[k,recipeCost(s,r,k,1)]));}
function eligibleIngredient(r,key,item,m,minQuality=""){return ingredientMatches(key,item.flags?.[ID]?.material,m)&&qualityEligible(r,key,m)&&(!(r.runeStructure??[]).includes(key)||!minQuality||tierIndex(m?.rarity)>=tierIndex(minQuality));}
function allocations(items,s,r,q,minQuality="",options={},gradeCap=null){
 const mats=catalog().materials,defs=new Map(items.map(i=>[i._id,materialDefinition(i,mats)])),costs=ingredientCosts(s,r,options);
 if(minQuality&&!MATERIAL_TIERS.includes(minQuality))throw Error("Unknown material quality.");
 const keys=Object.keys(r.ingredients).sort((a,b)=>{const weight=k=>k.startsWith("tag:")?100-tierIndex(k.split(":")[2]):0;return weight(a)-weight(b);});
 const slots=ingredientSlots(costs,r.ingredients,keys),candidates=items.map(i=>({id:i._id,material:defs.get(i._id),materialId:i.flags?.[ID]?.material,quantity:Number(i.system.quantity??0),item:i})).filter(i=>i.material&&i.quantity>0);
 const {use,records}=allocateIngredientSlots({slots,candidates,quantity:q,selections:options.slots,legacy:options.ingredients,eligible:(slot,i)=>eligibleIngredient(r,slot.key,i.item,i.material,minQuality),rank:i=>tierIndex(i.material.rarity),label:slot=>ingredientLabel(slot.key,mats)});
 // Reject incompatible refining batches before starting the crafting challenge.
 if(r.output?.material)for(let run=0;run<q;run++)refinedMaterial(r,mats[r.output.material],records.filter(row=>row.run===run));
 const cap=gradeCap??professionTierRank(rankOf(s.learned?.[r.profession]?.xp??0,r.profession));
 if(outputCategory(r)&&records.some(row=>(r.runeStructure??[]).includes(row.key)&&tierIndex(row.material.rarity)>cap))throw Error("Your profession rank is too low to work that grade of structural material.");
 const structure=records.filter(x=>(r.runeStructure??[]).includes(x.key)).map(x=>x.material.rarity??"common");
 use.inputs=records.map(x=>x.material);use.records=records;use.options=options;use.quantity=q;use.quality=structure.length?MATERIAL_TIERS[Math.min(...structure.map(tierIndex))]:"common";use.capacity=outputCategory(r)?runeCapacity(use.quality):0;return use;
}
async function nativeItem(name,type){const key=type+":"+norm(name);if(itemCache.has(key)){try{const d=await fromUuid(itemCache.get(key));if(d)return d;}catch(e){console.debug(ID,"Stale native item cache",key,e);}itemCache.delete(key);}
 const packs=[...game.packs].filter(p=>p.documentName==="Item"&&!p.collection.startsWith("world.ts-")).sort((a,b)=>Number(b.collection.startsWith("dnd5e."))-Number(a.collection.startsWith("dnd5e.")));
 const {doc,failures}=await findNativeItem(packs,name,type,norm);if(doc){itemCache.set(key,doc.uuid);return doc;}
 if(failures.length)console.warn(ID,"Native item lookup skipped unreadable compendiums",name,failures);
 throw Error("Missing installed 2014 item: "+name);}
export async function outputData(r,{materialQuality=null}={}){const o=r.output;if(o.material){const data=materialData(o.material);setNativeRarity(data.system,nativeItemRarity(data.system)||"common");return {data,qty:positive(o.qty??1)};}let data;if(r.fishingLookup){data=await purchasedGearData(r.fishingLookup);}else if(r.directOutput){data=copy(o);data.system??={};data.system.source={rules:"2014"};}else if(o.lookup){data=(await nativeItem(o.lookup,o.type)).toObject();delete data._id;delete data.folder;delete data.ownership;delete data._stats;delete data.sort;if(o.name)data.name=o.name;}else if(o.type==="weapon"||o.type==="equipment"){
 const template=o.type==="weapon"?"Spear":o.name.includes("Armor")?"Leather Armor":o.name.includes("Ring")?"Ring of Protection":o.name.includes("Cloak")?"Cloak of Protection":"Amulet of Health";
 try{data=(await nativeItem(template,o.type)).toObject();delete data._id;delete data.folder;delete data.ownership;delete data._stats;delete data.sort;data.effects=[];if(o.type!=="weapon")data.system.activities={};data.system.properties=[...(data.system.properties??[])].filter(k=>k!=="mgc");if(o.type==="weapon")data.system.magicalBonus="";if(data.system.armor)data.system.armor.magicalBonus="";data.system.attunement="";data.system.attuned=false;data.system.equipped=false;setNativeRarity(data.system,nativeItemRarity(o.system)||"uncommon");data.name=o.name;data.system.description=o.system.description;if(o.system.attunement==="required"){data.system.attunement="required";data.system.properties=[...new Set([...(data.system.properties??[]),"mgc"])];}if(o.system.armor?.value!==undefined)data.system.armor.value=o.system.armor.value;}catch(e){throw Error("Crafting template unavailable: "+template);}
 }else{data=copy(o);data.system??={};if(data.type==="consumable"){data.system.type??={value:"other"};data.system.uses??={max:"1",spent:0,autoDestroy:true};}}
 setNativeRarity(data.system,r.standardGrade?rarity[r.standardGrade]:nativeItemRarity(o.system)||nativeItemRarity(data.system)||"common");data.flags??={};data.flags[ID]??={};if(r.profession==="cooking"&&r.meal)data.flags[ID].meal=copy(r.meal);if(r.fishingGear){data.flags[ID].fishingGear={name:r.fishingLookup??r.name};data.system.equipped=false;data.system.attuned=false;data=tackleBoxData(data);}else if(!r.inventoryBag&&!r.potionBelt)data.img=craftedIcon(r,data);if(isPotion(data)){data.flags[ID].potion=true;data.system.type={...data.system.type,value:"potion"};}prepareCraftedConsumable(data,r.profession==="cooking"&&!!r.meal);if(data.system.description?.value)data.system.description.value=immersiveItemDescription(data.system.description.value);const construction=materialQuality&&r.qualitySetsRarity?{...r,constructionRank:Math.max(Number(r.constructionRank??r.rank)||1,[1,2,4,6,8,10][tierIndex(materialQuality)])}:r;applyWeaponRank(data,construction);
 if(r.constructionAC&&data.type==="equipment"&&Number(data.system.armor?.value)>0)data.system.armor.value=Number(data.system.armor.value)+r.constructionAC;
 return {data,qty:o.doses??1};}
export async function craftRecipe(a,id,quantity=1,rune=[],quality="",bulk=false,options={}){const q=positive(quantity,20),customName=normalizeCraftName(options.customName);let session;try{const crafted=await atomic(a,async tx=>{const r=catalog().recipes[id];if(!r)throw Error("Unknown recipe.");const reason=recipeReason(tx.s,id,r);if(reason)throw Error(reason);if(r.fishingGear&&bulk)throw Error("Fishing equipment is crafted individually.");if((r.inventoryBag||r.potionBelt)&&(q!==1||bulk))throw Error("Bags and potion belts must be crafted individually.");const rules=validateCraftQuantity(tx.s,r,q,bulk);options=cookingOptions(tx.s,r,options,bulk);const access=craftingAccess(r,sceneContext(a));if(!access.allowed)throw Error(access.reason);const station=access.station??{name:"Artisan’s Kit",type:r.profession,scene:access.sceneId};const use=allocations(tx.items,tx.s,r,q,quality,options);reserveRunes(tx,r,rune,q,use);const precious=rareNonRuneParts(tx,use,r);if(precious.length&&!await foundry.applications.api.DialogV2.confirm({window:{title:"Use high-quality materials?"},content:"<p>This recipe will consume "+precious.map(({item,n})=>esc(item.name)+" ×"+n).join(", ")+". Continue?</p>"}))throw Error("Crafting cancelled; materials retained.");const out=await outputData(r,{materialQuality:use.quality});applyRunes(out.data,r,rune,use);const score=bulk?await waitForBulk(r.name,bulkSeconds(nativeItemRarity(out.data.system),out.qty*q)*(backgroundId(tx.s)==="laborer"?.9:1),out.qty*q,v=>session={close:v.close,reveal:project=>revealCraftResult(project,v.modal)}):await attemptCraftChallenge(r,out,use,tx.s,v=>session=v,a,id),challenge=bulk?null:improveCraftedOutput(out,r,score,use,Math.random,tx.s);out.data.flags??={};out.data.flags[ID]??={};out.data.flags[ID].craftedRecipe=id;if(!sameCraftingAccess(access,r,sceneContext(a)))throw Error("Crafting access changed. Return to the safe area and keep the matching station or Artisan’s Kit available.");consumeCraftMaterials(tx,r,use,q);
 const project={id:foundry.utils.randomID(),recipe:id,name:out.data.name??r.name,challenge,quantity:q,profession:r.profession,rank:r.rank,xp:r.xp??10,station,ready:now(),output:out.data,outputQty:r.profession==="mining"&&!bulk?smeltingQuantity(tx.s.learned.mining?.talents,out.qty):out.qty*q};
 if(bulk)Object.assign(project,bulkOutputs(out,r,use,tx.s,rules,q,id));nameCraftProject(project,customName);completeProject(tx,project,a);if(qualifiesCraft(project))project.systemAchievement=awardInto(tx,a,"impossible-standard",BUILTINS["impossible-standard"]);return project;});if(crafted.systemAchievement)game.modules.get(ID)?.api?.announceSystemAchievement?.(a,crafted.systemAchievement);try{if(session)session.reveal(crafted);else revealCraftResult(crafted);}catch(e){session?.close();console.warn(ID,"Craft result display failed",e);ui.notifications.info(crafted.name+" ×"+crafted.outputQty+" crafted.");}return crafted;}catch(e){session?.close();throw e;}}
function completeProject(tx,p,a){for(const data of p.outputs?.map(x=>x.output)??[p.output]){data.flags??={};data.flags[ID]??={};data.flags[ID].craftedRecipe=p.recipe;data.flags[ID].craftRarity=setNativeRarity(data.system,nativeItemRarity(data.system)||"common");const recipe=catalog().recipes[p.recipe];if(recipe&&!recipe.fishingGear&&!recipe.output?.material)data.img=craftedIcon(recipe,data);craftSignature(data,a);}if(p.outputs){for(const row of p.outputs)tx.add(row.output,row.quantity);}else tx.add(p.output,p.outputQty);const record=tx.s.learned[p.profession];if(record){record.crafted??={};const count=Number(record.crafted[p.recipe]??0);p.xpAward=craftDiscovery(tx.s,p,record,catalog().recipes[p.recipe],rankOf(record.xp,p.profession));p.xpAward.total=advancementXP(tx.s,p.profession,p.xpAward.total);record.crafted[p.recipe]=count+p.quantity;}}
export async function claimProject(a,id){return atomic(a,tx=>{const p=tx.s.projects.find(x=>x.id===id);if(!p||p.ready>now())throw Error("Project is not complete.");if(!projectStation(a,p))throw Error("Return to "+(p.station?.name??STATION_TYPES[p.profession]??"the crafting station")+" to collect.");completeProject(tx,p,a);tx.s.projects=tx.s.projects.filter(x=>x.id!==id);return p.name;});}
export async function completeDueProjects(a){gm();return atomic(a,tx=>{const done=tx.s.projects.filter(p=>p.ready<=now()&&projectStation(a,p));for(const p of done)completeProject(tx,p,a);tx.s.projects=tx.s.projects.filter(p=>!done.includes(p));return done.length;});}
// Each corpse is shared world state. The active GM serializes claims across all clients.
const harvestLocks=new Set(), harvestingActors=new Set(), pendingHarvest=new Map(), campfireLocks=new Set(), CHANNEL="module."+ID;
function activeGM(){return game.users.activeGM??game.users.find(u=>u.active&&u.isGM);}
function tokenDoc(t){return t?.document??t;}
function creatureInfo(t){return readCreature(tokenDoc(t));}
function defaultCreatureProfile(info,c){const n=norm(info.name),key=info.type==="dragon"?"dragon":n.includes("drider")?"drider":n.includes("spider")?"spider":info.type;const profile={...(key==="dragon"?{...PROFILES.dragon,...c.profiles.dragon}:c.profiles[key]??{})};const add=(k,v)=>{if(!Object.hasOwn(profile,k))profile[k]=v;};if(info.type==="dragon"){add("horn",2);add("claw",2);add("blood",2);add("gland",{quantity:1,chance:35});}if(/auroch|bull|goat|minotaur|ram/.test(n))add("horn",2);if(/owlbear|bear|wolf|fox|cat|lion|tiger/.test(n)){add("fur",2);add("claw",2);}if(/owlbear|eagle|hawk|roc|griffon|raven/.test(n))add("feather",2);if(key==="spider"){add("tooth",2);add("gland",{quantity:1,chance:35});}if(/owlbear/.test(n)){delete profile.chitin;add("hide",2);}return profile;}
function bestiaryState(){return game.settings.get(ID,BESTIARY_SETTING)??{};}
function resolvedCreatureProfile(info,c=catalog()){return resolveBestiary(info,c,bestiaryState(),defaultCreatureProfile(info,c));}
function creatureProfile(t){const doc=tokenDoc(t),a=doc?.actor??doc,info=creatureInfo(t);const override=doc.getFlag?.(ID,"harvestProfile")??a.getFlag?.(ID,"harvestProfile");if(override&&typeof override==="object")return {kind:"Token / actor override",profile:edibleProfile(info,info.type==="dragon"?{...PROFILES.dragon,...override}:override)};return resolvedCreatureProfile(info);}
function creatureMaterials(t){const c=catalog(),info=creatureInfo(t);return bestiaryRows(info,c,creatureProfile(t).profile);}
function defeated(t){return npcDefeated(t);}
export function harvestingAbility(){const id="tsHarvestAction1";return {name:"Harvest",type:"feat",img:professionBookIcon("harvesting"),system:{type:{value:""},source:{rules:"2014"},description:{value:"<p>Target one defeated creature to recover its materials, or clear your targets and use Harvest to choose a nearby plant. Plants do not need to be targeted. Each component has a separate chance to drop. Higher Harvesting ranks and talents improve odds and yields. Tiny, Small and Medium creatures allow one harvest; Large creatures allow two different harvesters; Huge and Gargantuan creatures allow each character one harvest. All harvesters share a finite pool of recoverable materials. Failed rolls still use the attempt.</p>"},activities:{[id]:{_id:id,type:"utility",name:"Harvest",activation:{type:"action",value:1},consumption:{targets:[]},target:{affects:{type:"creature",count:"1"},template:{type:""}},range:{units:"any"}}}},flags:{[ID]:{professionAbility:"harvest"}}};}
// Harvesting rank 1 is a derived default for every character. Do not write actor data just to expose it.
export async function initializeProfessions(a){if(!a?.isOwner||a.type!=="character")return;return professionState(a);}
// Explicit GM action only: optional native feat for users of the standard sheet.
export async function installHarvestAbility(a){gm();ensure(a);if(a.items.some(i=>i.getFlag(ID,"professionAbility")==="harvest"))return;const data=harvestingAbility();validateProfessionItem(data);const [item]=await a.createEmbeddedDocuments("Item",[data]);if(!item)throw Error("Harvest ability could not be created. The System action remains available.");return item;}
const combatHarvestMessage="You cannot harvest during combat.";
function harvestBlocked(scene){
 const active=c=>c?.started&&(!c.scene||(c.scene.id??c.scene)===scene?.id);
 return active(game.combat)||game.combats?.some(active);
}
function requireHarvestPeace(scene){if(harvestBlocked(scene))throw Error(combatHarvestMessage);}
async function resolveHarvest(a,t,requestId,userId,direct=false){
 requireResourceInventory(a);
 gm();const doc=tokenDoc(t),id=doc?.uuid;if(!id||doc.documentName!=="Token")throw Error("Select one defeated enemy.");
 requireHarvestPeace(doc.parent);
 const requester=game.users.get(userId);if(!requester?.active||!a?.testUserPermission(requester,"OWNER")||a.type!=="character")throw Error("You do not own that character.");
 if(!doc.parent?.tokens.some(x=>x.actor?.uuid===a.uuid))throw Error("Your character must be present on the enemy's scene.");
 if(doc.hidden&&!requester.isGM)throw Error("Cannot harvest a hidden enemy.");if(direct&&![...doc.parent.tokens].some(token=>corpseParticipantToken(token,a,doc.parent)&&withinLootRange(token,doc,doc.parent.grid?.size??100)))throw Error("Move a friendly character within two grid squares.");
 if(harvestLocks.has(id))throw Error("Another harvest is being resolved. Try again.");if(!defeated(doc))throw Error("This enemy is not defeated.");
 const access=harvestAccess(doc.getFlag(ID,"harvested"),creatureInfo(doc).size,a.baseActor?.uuid??a.uuid);if(!access.allowed)throw Error(access.reason);
 if(locks.has(a.uuid)||harvestingActors.has(a.uuid))throw Error("This character already has a profession operation in progress.");
 const info=creatureInfo(doc),rows=creatureMaterials(doc),mats=Object.fromEntries(rows.map(r=>[r.id,r.material]));if(!rows.length)throw Error("No harvesting profile for this creature. Ask the GM to configure it.");
 harvestLocks.add(id);harvestingActors.add(a.uuid);let marked=false;
 try{
  // Mark before awarding. On interruption the claim remains locked for GM review.
  const pooled=initializeHarvestPool(access.state,rows);const claim=startHarvestClaim(pooled,a.baseActor?.uuid??a.uuid,requestId,a.uuid);await doc.setFlag(ID,"harvested",claim);marked=true;
  // Resolve against the already reserved first claim, never once per harvester.
  let crystal=null;const role=encounterRole(doc);
  if(rollHarvestCrystal(info,role,access.state.claims)){
   try{
    const item=await chooseProgressionReward(info,role,"ascension",{packs:game.packs,report:msg=>{console.warn(ID,msg);ui.notifications.warn(msg+" Check Build All Compendiums.");}});
    if(item){
     const clean=validateProfessionItem(normalizePackData(item,copy));
     if(clean.flags?.[ID]?.consumable?.kind!=="ascension"||!clean.flags[ID].consumable.key)throw Error("Ascension metadata did not survive validation.");
     crystal=clean;
    }
   }catch(error){console.warn(ID,"Boss harvest crystal unavailable",error);ui.notifications.warn("Could not generate boss harvest ascension crystal: "+error.message);}
  }
  if(activeGM()?.id!==game.user.id)throw Error("The active GM changed during harvesting.");
  const result=await atomic(a,tx=>{
   if(harvestReceipt(tx.s.claims,id))throw Error("This corpse has already been harvested by this character.");
   tx.catchProfession="harvesting";
   const p=tx.s.learned.harvesting,rank=rankOf(p.xp,"harvesting"),counts={},rolls=[],before=p.xp;
   const unique=[];for(const {id:k,material,result:roll} of resolveHarvestRolls(remainingHarvestRows(pooled,rows),rank,p.talents??{})){let quantity=Math.min(pooled.pool[k],roll.quantity);if(quantity&&!roll.unique&&String(material.rarity).toLowerCase()==="common"&&backgroundId(tx.s)==="street-urchin"&&Math.random()<.05)quantity=Math.min(pooled.pool[k],quantity+1);rolls.push({id:k,...roll,quantity});if(!quantity)continue;if(roll.unique)unique.push(k);counts[k]=quantity;grantMaterial(tx,k,quantity,material);discover(tx.s,"harvesting",k,material);if(harvestRank(p.talents,"appraisal"))learnMaterialProperties(tx.s,k,material); }
   if(crystal)tx.add(crystal,1);
   const crystalReward=crystal?rewardRow(crystal.flags[ID].consumable.key,{name:crystal.name,rarity:crystal.flags[ID].consumable.tier??crystal.system.rarity},1,crystal.img):null;
   earned(tx.s,"harvesting",harvestXP(rank,info.cr));const xp=p.xp-before;tx.s.claims[harvestClaimKey(id)]={requestId,counts,unique,xp,huntingHarvest:huntHarvestReceipt(doc.actor,counts,mats,materialIcon),...(crystalReward?{crystal:crystalReward}:{})};return {counts,rolls,rank,xp,unique,crystal:crystalReward};
  });
  await doc.setFlag(ID,"harvested",finishHarvestClaim(claim,requestId,result.unique,result.counts));
  const loot=Object.entries(result.counts).map(([k,n])=>"<li>"+esc(mats[k].name)+" ("+esc(mats[k].rarity)+") ×"+n+"</li>").join("")+(result.crystal?"<li><strong>"+esc(result.crystal.name)+"</strong> ("+esc(result.crystal.rarity)+") ×1</li>":"");
  try{await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),content:"<h3>Harvest — "+esc(info.name||doc.name)+"</h3><p>"+esc(info.type||"Unknown type")+" · CR "+esc(info.cr??"unavailable")+" · The System "+esc(game.modules.get(ID).version)+"</p><p>Harvesting Rank "+result.rank+" · +"+result.xp+" PXP</p>"+(loot?"<ul>"+loot+"</ul>":"<p>No usable materials recovered.</p>")});}catch(error){console.warn(ID,"Harvest completed but chat message failed",error);}
  return {...result,rewards:[...Object.entries(result.counts).map(([k,n])=>rewardRow(k,mats[k],n,materialIcon(k,mats[k]))),...(result.crystal?[result.crystal]:[])]};
 }catch(e){if(marked){console.error(ID,"Harvest claim requires review",id,e);throw Error(e.message+" The corpse claim remains locked to prevent duplicate loot; ask the GM to review it.");}throw e;}finally{harvestLocks.delete(id);harvestingActors.delete(a.uuid);}
}
export async function harvestTarget(a){
 ensure(a);const targets=[...game.user.targets];if(!targets.length)return harvestNearbyPlant(a);if(targets.length!==1)throw Error("Target exactly one defeated enemy, or clear your targets to gather nearby plants.");
 return harvestCorpse(a,targets[0].document);
}
export async function harvestCorpse(a,doc,direct=false){
 requireHarvestPeace(doc.parent);
 requireResourceInventory(a);
 ensure(a);const grid=doc.parent?.grid?.size??100,anchor=gatheringRewardAnchor(a,{x:doc.x+doc.width*grid/2,y:doc.y+doc.height*grid/2});if(!defeated(doc))throw Error("This enemy is not defeated.");const access=harvestAccess(doc.getFlag(ID,"harvested"),creatureInfo(doc).size,a.baseActor?.uuid??a.uuid);if(!access.allowed)throw Error(access.reason);
 const gmUser=activeGM();if(!gmUser)throw Error("An active GM is required to resolve shared corpse loot.");
 const id=foundry.utils.randomID(24),msg={type:"harvestRequest",id,actor:a.uuid,target:doc.uuid,user:game.user.id,direct};
 const result=game.user.id===gmUser.id?await resolveHarvest(a,doc,id,game.user.id,direct):await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pendingHarvest.delete(id);reject(Error("No GM response. Check the corpse and inventory before trying again."));},20000);pendingHarvest.set(id,{resolve,reject,timer});game.socket.emit(CHANNEL,msg);});
 try{showGatheringRewards("corpse",result.rewards,{anchor,note:"+"+result.xp+" PXP"});}catch(e){console.warn(ID,"Harvest reward display",e);}return result;
}

export async function reviewHarvestClaim(){
 gm();if(activeGM()?.id!==game.user.id)throw Error("The active GM must review harvest claims.");
 const targets=[...game.user.targets];if(targets.length!==1||targets[0].actor?.type!=="npc")throw Error("Target one creature with a pending harvest claim.");
 const doc=tokenDoc(targets[0]),id=doc.uuid;if(harvestLocks.has(id))throw Error("A harvest is currently running.");
 const state=readHarvestClaims(doc.getFlag(ID,"harvested")),pending=state.claims.find(c=>c.status==="pending");
 if(!pending){ui.notifications.info("No pending harvest claim on this corpse.");return;}
 harvestLocks.add(id);
 try{
  // Older records store the base actor ID only. Inspect the matching scene actor and base actor.
  const candidates=new Map();
  const add=a=>{if(a?.type==="character")candidates.set(a.uuid,a);};
  if(pending.actorUuid)try{add(await fromUuid(pending.actorUuid));}catch(error){console.warn(ID,"Unable to resolve harvest actor",error);}
  else{for(const t of doc.parent?.tokens??[])if(t.actor?.uuid===pending.actor||t.actor?.baseActor?.uuid===pending.actor)add(t.actor);try{add(await fromUuid(pending.actor));}catch(error){console.warn(ID,"Unable to resolve legacy harvest actor",error);}}
  const records=[...candidates.values()].map(a=>({a,receipt:harvestReceipt(a.getFlag(ID,KEY)?.claims,id)}));
  const proven=records.find(({receipt})=>receipt===true||receipt?.requestId===pending.requestId);
  const rows=creatureMaterials(doc),keys=new Set(rows.map(r=>r.id));
  const inventory=records.map(({a,receipt})=>"<h4>"+esc(a.name)+" · "+(receipt?"Recorded claim":"No recorded claim")+"</h4><p>Current harvesting XP: "+esc(professionState(a).learned.harvesting.xp)+"</p><ul>"+(a.items.filter(i=>keys.has(i.getFlag(ID,"material"))||i.getFlag(ID,"materialDefinition")?.origin===creatureInfo(doc).name).map(i=>"<li>"+esc(i.name)+" ×"+esc(i.system.quantity)+"</li>").join("")||"<li>No matching materials currently held.</li>")+"</ul>").join("");
  const detail="<p>"+esc(creatureInfo(doc).name)+" — pending harvest</p>"+(proven?"<p>The character has a saved harvest receipt. Complete the existing claim without awarding additional loot. Check the inventory below for any missing rewards.</p>":"<p>No matching receipt could be verified. Materials may still have been awarded. Inspect the character before allowing another attempt.</p>")+inventory;
  const result=await prompt("Review Harvest Claim",detail+select("resolution",proven?[["complete","Mark existing claim complete (no additional loot)"]]:[["complete","Mark attempt spent (no additional loot)"],["retry","Release pending attempt — confirmed no loot or XP awarded"]]),["resolution"],"Apply",520);
  if(!result)return;
  if(result.resolution==="retry"&&(proven||!await foundry.applications.api.DialogV2.confirm({window:{title:"Release harvest attempt?"},content:"<p>Only release this attempt if you have confirmed that no items or XP were awarded. This will allow the same character to roll again.</p>"})))return;
  if(!sameProfessionState(readHarvestClaims(doc.getFlag(ID,"harvested")),state))throw Error("The corpse changed during review. Reopen the review.");
  // If a legacy receipt cannot identify specific unique items, reserve possible unique drops conservatively.
  const unique=proven?.receipt?.unique??(result.resolution==="complete"?rows.filter(({rule,material})=>rule.unique??material.tags?.includes("boss")).map(r=>r.id):[]);
  await doc.setFlag(ID,"harvested",recoverHarvestClaim(state,pending.requestId,result.resolution,unique,proven?.receipt?.counts??(result.resolution==="complete"?state.pool??{}:{})));
  ui.notifications.info(result.resolution==="retry"?"Pending attempt released; harvest again.":"Harvest claim completed without granting duplicate loot.");
 }finally{harvestLocks.delete(id);}
}

// GM manual harvest uses exactly the same single-target loot rules.
export async function harvestEncounter(a){gm();return harvestTarget(a);}
function campfireInventory(items){
 const wood=items.filter(i=>{const flags=i.flags?.[ID]??{};return isCampfireFuel(flags.material,flags.materialDefinition??catalog().materials[flags.material]);});
 return {wood,quantity:wood.reduce((n,i)=>n+Number(i.system.quantity??0),0),tinderbox:items.some(isTinderbox)};
}
function campfireStatus(a){
 const ctx=sceneContext(a),inv=campfireInventory(a.items);
 const reason=ctx.combat?"Unavailable during combat":!ctx.safe?"Requires a safe area":!inv.tinderbox?"Tinderbox required":inv.quantity<CAMPFIRE_WOOD?"Requires "+CAMPFIRE_WOOD+" fuel materials":"Ready";
 return {allowed:reason==="Ready",reason,quantity:inv.quantity};
}
async function resolveCampfire(a,scene,tokenId,userId,requestId){
 gm();const user=game.users.get(userId),token=scene?.tokens.get(tokenId);
 if(scene?.documentName!=="Scene"||!user?.active||a?.type!=="character"||!a.testUserPermission(user,"OWNER")||token?.actor?.uuid!==a.uuid||token.hidden)throw Error("Select your own character in the scene.");
 if([...game.combats].some(c=>c.started&&(!c.scene||c.scene.id===scene.id)))throw Error("Cannot place a cooking fire during combat.");
 if(campfireLocks.has(a.uuid))throw Error("A cooking fire is already being placed.");campfireLocks.add(a.uuid);
 const receipt="campfire:"+requestId;let tile=null,paid=false;
 try{
  const already=[...scene.tiles].find(t=>t.getFlag(ID,"campfirePlacement")?.request===requestId);
  if(already){if(a.getFlag(ID,KEY)?.claims?.[receipt]){if(already.hidden)await already.update({hidden:false});return already.uuid;}throw Error("Cooking fire placement is already pending GM review.");}
  if(!professionState(a).learned.cooking)throw Error("Learn Cooking first.");
  const grid=Number(scene.grid?.size)||100,rects=[...scene.tiles].filter(t=>!t.hidden&&t.getFlag(ID,SAFE_FLAG)).map(t=>({x:t.x,y:t.y,width:t.width,height:t.height}));
  const occupied=[...scene.tokens].map(t=>({x:t.x,y:t.y,width:t.width*grid,height:t.height*grid})).concat([...scene.tiles].filter(t=>t.getFlag(ID,STATION_FLAG)).map(t=>({x:t.x,y:t.y,width:t.width,height:t.height})));
  const position=campfirePosition(token,scene,rects,!!scene.getFlag(ID,SAFE_FLAG),occupied);
  if(!position)throw Error("No free adjacent space inside the safe area.");
  const inv=campfireInventory(a.items);if(!inv.tinderbox||inv.quantity<CAMPFIRE_WOOD)throw Error("Requires two fuel materials (Wood, Twigs or Mushroom Fibers) and a Tinderbox.");
  [tile]=await scene.createEmbeddedDocuments("Tile",[{...position,hidden:true,texture:{src:stationArt("campfire")},flags:{[ID]:{[STATION_FLAG]:{type:"campfire",name:"Cooking Fire",range:Number(scene.grid?.distance)||5},campfirePlacement:{request:requestId,actor:a.uuid}}}}]);
  if(!tile)throw Error("Could not place cooking fire.");
  await atomic(a,tx=>{if(tx.s.claims[receipt])throw Error("Cooking fire already paid for.");if(!tx.s.learned.cooking)throw Error("Learn Cooking first.");const inv=campfireInventory(tx.items);if(!inv.tinderbox||inv.quantity<CAMPFIRE_WOOD)throw Error("Requires two fuel materials (Wood, Twigs or Mushroom Fibers) and a Tinderbox.");let need=CAMPFIRE_WOOD;for(const item of inv.wood){const n=Math.min(need,Number(item.system.quantity??0));if(n>0)tx.take(item,n);need-=n;if(!need)break;}tx.s.claims[receipt]=true;});
  paid=true;await tile.update({hidden:false});return tile.uuid;
 }catch(error){
  if(tile&&!paid&&!a.getFlag(ID,KEY)?.claims?.[receipt])try{await tile.delete();}catch(e){console.warn(ID,"Could not remove pending cooking fire",e);}
  if(tile&&(paid||a.getFlag(ID,KEY)?.claims?.[receipt]))throw Error("Cooking fire paid for, but placement requires GM review. Do not pay again.");
  throw error;
 }finally{campfireLocks.delete(a.uuid);}
}
export async function placeCookingFire(a){
 ensure(a);if(!canvas.scene||!canvas.ready)throw Error("Open a scene first.");
 const status=campfireStatus(a);if(!status.allowed)throw Error(status.reason);
 const candidates=(canvas.tokens?.placeables??[]).filter(t=>t.actor?.uuid===a.uuid&&!t.document.hidden),token=candidates.find(t=>t.controlled)??candidates[0];if(!token)throw Error("Place your character on the map.");
 const g=activeGM();if(!g)throw Error("An active GM is required to place a shared cooking fire.");
 const id=foundry.utils.randomID(24),scene=canvas.scene;
 const result=g.id===game.user.id?await resolveCampfire(a,scene,token.id,game.user.id,id):await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pendingHarvest.delete(id);reject(Error("No GM response. Check your Wood and scene before retrying."));},30000);pendingHarvest.set(id,{resolve,reject,timer});game.socket.emit(CHANNEL,{type:"campfireRequest",id,actor:a.uuid,target:scene.uuid,token:token.id,user:game.user.id});});
 ui.notifications.info("Cooking fire placed.");return result;
}
const fishingDecisions=new Map();
async function chooseFishingStep(requester,requestId,step,fxId=null){
 if(requester.id===game.user.id)return fishingStepDialog(step,fxId);
 const ticket=foundry.utils.randomID(24),fallback=step.kind==="landed"?"keep":step.kind==="select"?"default":step.kind==="bobber"?"skip":step.kind==="bobber-result"?"original":"abandon";
 return new Promise(resolve=>{
  const timer=setTimeout(()=>{fishingDecisions.delete(ticket);resolve(fallback);},90000);
  fishingDecisions.set(ticket,{user:requester.id,requestId,timer,resolve});
  game.socket.emit(CHANNEL,{type:"fishingStep",user:requester.id,requestId,ticket,step});
 });
}
async function resolveTrainerPurchase(a,token,userId,lesson,expectedCost,expectedNext){
 const requester=game.users.get(userId);
 if(activeGM()?.id!==game.user.id||!requester?.active||a?.type!=="character"||!a.testUserPermission(requester,"OWNER")||a.getFlag(ID,"draft")||!trainerInRange(a,token,requester)||!trainerConfig(token)?.enabled)throw Error("Select your own character near an available trainer.");
 if(requester.viewedScene&&requester.viewedScene!==token.parent.id)throw Error("Trainer is not in your current scene.");
 return atomic(a,tx=>{
  const config=trainerConfig(token);
  if(!config?.enabled||!trainerInRange(a,token,requester))throw Error("Trainer no longer available.");
  const row=trainerOffers(config,catalog(),tx.s,tx.items,Number(a.system.currency?.gp??0)).find(x=>x.id===lesson);
  if(!row||row.reason)throw Error(row?.reason||"Lesson no longer offered.");
  if(row.cost!==expectedCost||row.next!==expectedNext)throw Error("Training offer changed. Review the updated price.");
  tx.payGold(row.cost);
  if(row.kind==="profession")learnInto(tx.s,row.profession);
  else if(row.kind==="recipe"){tx.s.recipes??={};tx.s.recipes[row.key]=true;}
  else if(row.kind==="fishing"){tx.s.fishingTraining??={};tx.s.fishingTraining[row.key]=row.next;}
  else throw Error("Unknown lesson.");
  return {name:row.name,cost:row.cost};
 });
}
async function requestTrainerPurchase(a,token,row){
 ensure(a);
 const gmUser=activeGM();if(!gmUser)throw Error("An active GM is required for training.");
 if(gmUser.id===game.user.id)return resolveTrainerPurchase(a,token,game.user.id,row.id,row.cost,row.next);
 const id=foundry.utils.randomID(24);
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{pendingHarvest.delete(id);reject(Error("No GM response. Check your gold and learned skills before retrying."));},30000);
  pendingHarvest.set(id,{resolve,reject,timer});
  game.socket.emit(CHANNEL,{type:"trainerRequest",id,user:game.user.id,actor:a.uuid,target:token.uuid,lesson:row.id,cost:row.cost,next:row.next});
 });
}
// NPC services deliberately bypass the player's talent and recipe requirements,
// never the material costs, NPC expertise, safe interaction or advancement gates.
function artisanServiceAccess(a,token,user){
 if(!user?.active||a?.type!=="character"||!a.testUserPermission(user,"OWNER")||a.getFlag(ID,"draft")||!trainerInRange(a,token,user)||!trainerConfig(token)?.enabled)throw Error("Select your own character near an available artisan.");
 if(user.viewedScene&&user.viewedScene!==token.parent.id)throw Error("Artisan is not in your current scene.");
 if([...game.combats].some(c=>c.started&&(!c.scene||c.scene.id===token.parent.id)))throw Error("Artisan services are unavailable in combat.");
}
function artisanMaterials(items,r,row,options){
 const state={learned:{}},use=allocations(items,state,r,1,options.quality??"",{slots:options.slots??{}},row.maxGrade);
 if(use.records.some(x=>tierIndex(x.material.rarity)>row.maxGrade))throw Error("The artisan cannot work materials of that grade for this service.");
 const runes=idsOf(options.runes);
 if(runes.some(id=>!RUNES[id]||RUNES[id].ancient||tierIndex(RUNES[id].tier)>row.maxGrade))throw Error("Only compatible non-ancient runes within the service grade are accepted.");
 reserveRunes({items},r,runes,1,use);
 if((use.refinedRuneTier??0)>row.maxGrade)throw Error("Refined rune exceeds the allowed grade.");
 return {use,runes};
}
async function resolveArtisanService(a,token,userId,request,requestId){
 const user=game.users.get(userId);if(activeGM()?.id!==game.user.id)throw Error("An active GM must resolve artisan services.");
 artisanServiceAccess(a,token,user);
 if(!["commission","mentor"].includes(request?.mode)||typeof request.recipe!=="string"||typeof requestId!=="string")throw Error("Invalid artisan service request.");
 return atomic(a,async tx=>{
  const receipt="artisan:"+requestId;const prior=tx.s.claims[receipt];if(prior)return prior;
  const c=catalog(),r=c.recipes[request.recipe],row=artisanOffers(trainerConfig(token),c,tx.s,Number(a.system.currency?.gp??0),request.mode).find(x=>x.key===request.recipe);
  if(!r||!row||row.reason)throw Error(row?.reason??"This service is no longer available.");
  if(row.cost!==request.cost)throw Error("The service price changed. Review the quote.");
  if(request.mode==="mentor"&&request.completed!==true)throw Error("Complete the supervised crafting exercise first.");
  const {use,runes}=artisanMaterials(tx.items,r,row,request);
  const out=await outputData(r,{materialQuality:use.quality});applyRunes(out.data,r,runes,use);
  // Fixed normal-quality result, including the same material and meal inheritance
  // as independent crafting. No talent-based perks or random masterwork upgrades.
  use.refinedRuneTier=0;
  improveCraftedOutput(out,r,null,use,Math.random,{learned:{}},{chance:0,upgraded:false,to:nativeItemRarity(out.data.system)});
  if(tierRank(nativeItemRarity(out.data.system))>row.maxGrade)throw Error("The resulting item exceeds the service grade.");
  artisanServiceAccess(a,token,user);
  tx.payGold(row.cost);
  for(const [id,n] of use){const item=tx.items.find(i=>i._id===id);if(!item)throw Error("Ingredient no longer available.");tx.take(item,n);}
  const project={recipe:request.recipe,profession:r.profession,name:out.data.name,quantity:1,output:out.data,outputQty:out.qty,challenge:{chance:0,upgraded:false},xpAward:{total:0}};
  out.data.flags??={};out.data.flags[ID]??={};Object.assign(out.data.flags[ID],{craftedRecipe:request.recipe,craftRarity:setNativeRarity(out.data.system,nativeItemRarity(out.data.system)||"common"),artisanService:{mode:request.mode,artisan:token.actor?.name??token.name}});
  nameCraftProject(project,normalizeCraftName(request.customName));tx.add(project.output,project.outputQty);
  if(request.mode==="mentor"){project.xpAward=mentorshipXP(tx.s,request.recipe,r);project.xpAward.total=advancementXP(tx.s,r.profession,backgroundXP(tx.s,r.profession,project.xpAward.total));}
  const result={...project,cost:row.cost};tx.s.claims[receipt]=result;return result;
 });
}
async function requestArtisanService(a,token,row){
 ensure(a);artisanServiceAccess(a,token,game.user);
 const v=await craftingPrompt(a,row.key,false,row);if(!v)return;
 const r=catalog().recipes[row.key],request={mode:row.kind,recipe:row.key,cost:row.cost,quality:v.quality??"",runes:chosenRunes(v),slots:v.slots??{},customName:v.customName??""};
 const items=accessibleRecipeItems(a.items,inventoryView(a).where,PACKED_KEY,bagsOpen(a)).map(i=>i.toObject());
 const {use}=artisanMaterials(items,r,row,request);
 request.slots=Object.fromEntries(use.records.map(x=>[JSON.stringify([x.key,x.slot]),x.id]));
 const summary=[...use].map(([id,n])=>esc(items.find(i=>i._id===id)?.name??id)+" ×"+n).join(", ");
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:row.kind==="mentor"?"Confirm Supervised Craft":"Confirm Commission"},content:"<p>"+esc(row.name)+" · "+row.cost+" gp</p><p>Consumes: "+summary+"</p><p>No permanent recipe unlock or masterwork bonus.</p>"}))return;
 let session;try{
  if(row.kind==="mentor"){const out=await outputData(r,{materialQuality:use.quality});await attemptCraftChallenge(r,out,use,{learned:{}},v=>session=v,a,row.key);request.completed=true;}
  const gmUser=activeGM();if(!gmUser)throw Error("An active GM is required for artisan services.");
  const id=foundry.utils.randomID(24);
  const result=gmUser.id===game.user.id?await resolveArtisanService(a,token,game.user.id,request,id):await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{pendingHarvest.delete(id);reject(Error("No GM response. Check inventory and gold before retrying."));},30000);
   pendingHarvest.set(id,{resolve,reject,timer});game.socket.emit(CHANNEL,{type:"artisanRequest",id,user:game.user.id,actor:a.uuid,target:token.uuid,request});
  });
  if(session)session.reveal(result);else revealCraftResult(result);return result;
 }catch(e){session?.close();throw e;}
}

async function interactProfessionTrainer(a,node){
 const token=await fromUuid(node.tokenUuid);
 if(!trainerInRange(a,token))throw Error("Move closer to the trainer.");
 return trainerWindow(a,token,{catalog,state:professionState,purchase:requestTrainerPurchase,service:requestArtisanService});
}
async function requestShop(a,tile,request){
 ensure(a);const gmUser=activeGM();if(!gmUser)throw Error("An active GM is required.");
 if(gmUser.id===game.user.id)return resolveShopAction(a,tile,game.user,request,atomic);
 const id=foundry.utils.randomID(24);return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{pendingHarvest.delete(id);reject(Error("No GM response. Check inventory and gold before retrying."));},30000);
  pendingHarvest.set(id,{resolve,reject,timer});game.socket.emit(CHANNEL,{type:"shopRequest",id,user:game.user.id,actor:a.uuid,target:tile.uuid,request});
 });
}
async function requestPuzzle(a,tile,request){
 ensure(a);const gmUser=activeGM();if(!gmUser)throw Error("An active GM is required.");
 if(gmUser.id===game.user.id)return resolvePuzzleAction(a,tile,game.user,request,atomic);
 const id=foundry.utils.randomID(24);return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pendingHarvest.delete(id);reject(Error("No GM response. Reopen the puzzle."));},30000);pendingHarvest.set(id,{resolve,reject,timer});game.socket.emit(CHANNEL,{type:"puzzleRequest",id,user:game.user.id,actor:a.uuid,target:tile.uuid,request});});
}
async function interactPuzzle(a,node){return openPuzzle(a,await fromUuid(node.tileUuid),requestPuzzle);}
async function interactShop(a,node){const tile=await fromUuid(node.tileUuid);return openShop(a,tile,requestShop);}
async function professionSocket(message){
 if(message?.type==="fishingReset"&&message.user===activeGM()?.id){for(const [id,p] of pendingHarvest)if(p.actor===message.actor&&p.profession==="fishing"){clearTimeout(p.timer);pendingHarvest.delete(id);p.reject(Error("Fishing state reset by GM."));}const session=fishingActors.get(message.actor);session?.cancel?.();if(session)session.reset=true;return;}
 if(message.type==="fishingStep"&&message.user===game.user.id&&pendingHarvest.has(message.requestId)){
  let choice;try{choice=await fishingStepDialog(message.step,pendingHarvest.get(message.requestId)?.fxId);}catch(e){console.warn(ID,"Fishing interaction",e);choice=message.step.kind==="landed"?"keep":message.step.kind==="bobber"?"skip":message.step.kind==="bobber-result"?"original":"abandon";}
  game.socket.emit(CHANNEL,{type:"fishingDecision",user:game.user.id,requestId:message.requestId,ticket:message.ticket,choice});return;
 }
 if(message.type==="fishingDecision"&&game.user.id===activeGM()?.id){
  const pending=fishingDecisions.get(message.ticket);
  if(pending&&pending.user===message.user&&pending.requestId===message.requestId){clearTimeout(pending.timer);fishingDecisions.delete(message.ticket);pending.resolve(message.choice);}return;
 }
 if(!message||typeof message!=="object"||typeof message.id!=="string")return;
 if(message.type==="harvestResult"&&message.user===game.user.id){const p=pendingHarvest.get(message.id);if(!p)return;pendingHarvest.delete(message.id);clearTimeout(p.timer);if(message.error)p.reject(Error(message.error));else p.resolve(message.result);return;}
 if(!["harvestRequest","campfireRequest","resourceRequest","trainerRequest","artisanRequest","shopRequest","puzzleRequest","forageRequest"].includes(message.type)||!game.user.isGM||activeGM()?.id!==game.user.id)return;
 const answer={type:"harvestResult",id:message.id,user:message.user};
 try{const a=await fromUuid(message.actor),target=await fromUuid(message.target);answer.result=message.type==="forageRequest"?await foraging.resolve(a,target,message.profession,message.user,message.options??{}):message.type==="puzzleRequest"?await resolvePuzzleAction(a,target,game.users.get(message.user),message.request??{},atomic):message.type==="shopRequest"?await resolveShopAction(a,target,game.users.get(message.user),message.request??{},atomic):message.type==="artisanRequest"?await resolveArtisanService(a,target,message.user,message.request,message.id):message.type==="trainerRequest"?await resolveTrainerPurchase(a,target,message.user,message.lesson,message.cost,message.next):message.type==="resourceRequest"?await resolveResource(a,target,message.node,message.profession,message.user,message.id,true,message.options??{}):message.type==="campfireRequest"?await resolveCampfire(a,target,message.token,message.user,message.id):await resolveHarvest(a,target,message.id,message.user,message.direct===true);}catch(e){answer.error=e.message;}game.socket.emit(CHANNEL,answer);
}
function legacySpots(scene=canvas.scene){return (scene?.getFlag(ID,SPOTS)??[]).filter(n=>!["salvaging","engineering","inscription"].includes(n.profession)).map(n=>n.profession==="herbalism"?{...n,profession:"harvesting",talent:n.talent==="0-1"?"2-1":n.talent==="0-2"?"2-2":undefined}:n.profession==="harvesting"?{...n,talent:legacyBotanyTalent(n.talent)??n.talent}:n);}
function spots(scene=canvas.scene,includeHidden=false){const materials=catalog().materials;return [...legacySpots(scene).filter(n=>includeHidden||!n.hidden),...sceneBotanicalNodes(scene,{includeHidden}),...sceneMiningNodes(scene,{includeHidden}),...sceneFishingNodes(scene,{includeHidden})].map(n=>n.profession==="mining"?convertGemDeposit(n,materials):n);}
async function migrateGemDeposits(scene){const materials=catalog().materials,changes=[];for(const tile of scene.tiles){const n=tile.getFlag(ID,"miningNode");if(!n)continue;const next=convertGemDeposit(n,materials);if(next!==n)changes.push({_id:tile.id,["flags."+ID+".miningNode"]:next});}if(changes.length)await scene.updateEmbeddedDocuments("Tile",changes);const legacy=scene.getFlag(ID,SPOTS);if(Array.isArray(legacy)){const next=legacy.map(n=>n.profession==="mining"?convertGemDeposit(n,materials):n);if(next.some((n,i)=>n!==legacy[i]))await scene.setFlag(ID,SPOTS,next);}}
function gatheringCenters(a){
 const tokens=(canvas?.tokens?.placeables??[]).filter(t=>t.actor?.uuid===a.uuid&&(!t.document.hidden||game.user.isGM));
 const controlled=tokens.filter(t=>t.controlled);return (controlled.length?controlled:tokens).map(t=>t.center).filter(c=>Number.isFinite(c?.x)&&Number.isFinite(c?.y));
}
const sharedNodeLocks=new Set(),activeFishingRequests=new Map(),activeFishingActors=new Set(),fishingWritesAttempted=new Set();
const serializeFishingRecord=createResourceQueue();
let resourceMigration=null;
function usedNode(spot,scene=canvas.scene){return resourceUsed(scene,spot,day());}
const foraging=createForaging({nodes:spots,state:professionState,used:usedNode,catalog,request:requestForage});
installForagingHooks();
async function requestForage(a,scene,k,options){
 const gmUser=activeGM();if(!gmUser)throw Error("An active GM is required.");
 if(game.user.id===gmUser.id)return foraging.resolve(a,scene,k,game.user.id,options);
 return new Promise((resolve,reject)=>{const request=foundry.utils.randomID(24),timer=setTimeout(()=>{pendingHarvest.delete(request);reject(Error("No GM response. Check the tracker before retrying."));},180000);pendingHarvest.set(request,{resolve,reject,timer});game.socket.emit(CHANNEL,{type:"forageRequest",id:request,user:game.user.id,actor:a.uuid,target:scene.uuid,profession:k,options});});
}
export const useForaging=(a,k,mode)=>foraging.use(a,k,mode);
export function gatheringActions(a){return a?.type==="character"?[{name:"Search Area",action:"forage:area",img:professionBookIcon("harvesting")}]:[];}
export const completeDungeonForaging=(scene,turn,options)=>foraging.completeTurn(scene,turn,options);
function gatheringContext(a,s,k,spot,centers=gatheringCenters(a),scene=canvas.scene,ignorePending=false){
 const p=s.learned[k],record=resourceRecord(scene,spot,day());return {overflow:hasOverflow(a),centers,radius:(scene?.grid?.size??100)*2,rank:p?rankOf(p.xp,k):0,talents:p?.talents??{},used:record.used,reserved:!ignorePending&&k==="fishing"?fishingReservations(record).length:0,pending:!ignorePending&&!!record.pending};
}
function canDiscoverResource(a,n,centers=gatheringCenters(a),scene=canvas.scene,gm=gmDiscoveryInspection(canvas,game.user),s=professionState(a)){return nodeDiscovered(n,discoveryObservers(centers,s.learned.harvesting?.talents,backgroundId(s)==="royal-scout"?5:0),scene,{gm});}
function checkSpot(a,id,k,scene,requester){
 if(k==="harvesting")requireHarvestPeace(scene);
 requireResourceInventory(a);
 const spot=spots(scene).find(x=>x.id===id&&x.profession===k);if(!spot)throw Error("Gathering spot not available in this scene.");
 const grid=Number(scene.grid?.size)||100,centers=[...scene.tokens].filter(t=>t.actor?.uuid===a.uuid&&!t.hidden&&(requester.isGM||Number(t.disposition)===1)).map(t=>({x:Number(t.x)+Number(t.width)*grid/2,y:Number(t.y)+Number(t.height)*grid/2}));
 if(!centers.length)throw Error("Character must be on the resource's scene.");
 if(!canDiscoverResource(a,spot,centers,scene,requester.isGM&&requester.id===game.user.id&&gmDiscoveryInspection(canvas,game.user)))throw Error("Search for this resource before gathering it.");
 if(gatheringDistance(spot,centers)>Number(spot.radius??grid*2))throw Error("Move closer to the resource.");
 return {spot,centers};
}
async function recoverResource(scene,spot,record){
 if(spot.profession==="fishing")return serializeFishingRecord(scene.id,async()=>{
  let current=resourceRecord(scene,spot,day()),changed=false;
  for(const pending of fishingReservations(current)){
   if(activeFishingRequests.has(pending.id))continue;
   const actor=await fromUuid(pending.actor),receipt=actor?.getFlag(ID,KEY)?.claims?.[receiptKey(scene,spot)];
   if(receipt?.id===pending.id){current=settleFishingRecord(current,pending.id,receipt);changed=true;}
  }
  if(changed)await writeResourceRecord(scene,spot,current);
  return current;
 });
 if(!record.pending)return record;
 const actor=await fromUuid(record.pending.actor);
 const receipt=actor?.getFlag(ID,KEY)?.claims?.[receiptKey(scene,spot)];
 if(receipt?.id!==record.pending.id)return record;
 // A completed reward is never granted twice even if finalizing the scene write failed.
 const old=scene.getFlag(ID,"resourceUses")?.["n-"+encodeURIComponent(String(spot.id)).replaceAll(".","%2E")];
 const completed=completeRecord({period:"once",used:Number(old.used)||0,pending:old.pending},receipt);
 await writeResourceRecord(scene,spot,completed);
 return resourceRecord(scene,spot,day());
}
function prepareSharedResources(){
 if(activeGM()?.id!==game.user.id)return Promise.resolve();
 if(!resourceMigration)resourceMigration=(async()=>{
  for(const scene of game.scenes){
   try{await migrateGemDeposits(scene);}catch(e){console.warn(ID,"Gem deposit conversion",scene.name,e);}
   const nodes=spots(scene,true);if(!nodes.length)continue;
   await migrateSceneUses(scene,nodes,day(),sceneActors(scene,game.actors));
   for(const spot of nodes)if(!sharedNodeLocks.has(scene.id+":"+spot.id))try{const record=await recoverResource(scene,spot,resourceRecord(scene,spot,day()));await retireResource(scene,spot,record);}catch(e){console.warn(ID,"Resource claim recovery",spot.name,e);}
  }
 })().finally(()=>{resourceMigration=null;});
 return resourceMigration;
}
async function resolveResource(a,scene,id,k,userId,requestId,direct=false,options={}){
 gm();const requester=game.users.get(userId);
 if(activeGM()?.id!==game.user.id||!requester?.active||a?.type!=="character"||!a.testUserPermission(requester,"OWNER")||scene?.documentName!=="Scene"||!["harvesting","mining","fishing","archaeology"].includes(k))throw Error("An owned character and valid resource are required.");
 if(locks.has(a.uuid))throw Error("This character already has a profession operation in progress.");
 if(resourceMigration)await resourceMigration;
 if(k==="fishing")return resolveConcurrentFishing(a,scene,id,requester,requestId,options);
 const key=scene.id+":"+id;
 if(sharedNodeLocks.has(key))throw Error("Someone is already gathering at this node.");
 sharedNodeLocks.add(key);
 let record=null,spot=null,snapshot=null,reserved=false,result=null;
 try{
  const access=checkSpot(a,id,k,scene,requester);spot=access.spot;
  record=await recoverResource(scene,spot,resourceRecord(scene,spot,day()));
  const status=gatheringAccess(spot,gatheringContext(a,professionState(a),k,spot,access.centers,scene));
  if(!status.allowed)throw Error(status.reason);
  if(GATHERING.includes(k))await spendGatherTurn(a,scene);
  // Old character-based counters are migrated on GM startup. One scene-wide
  // reservation per node protects the final attempt across clients.
  snapshot=JSON.stringify(a.toObject());
  record=reserveRecord(record,requestId,a.uuid);await writeResourceRecord(scene,spot,record);reserved=true;
  if(activeGM()?.id!==game.user.id)throw Error("GM authority changed. Retry.");
  result=k==="fishing"?await resolveFishingReward(a,scene,id,requester,requestId,record.period,options):await resolveGatherReward(a,scene,id,k,requester,requestId,record.period,direct);
  const receipt=a.getFlag(ID,KEY)?.claims?.[receiptKey(scene,spot)];
  const completed=completeRecord(record,receipt);await writeResourceRecord(scene,spot,completed);
  await retireResource(scene,spot,completed);
  return result;
 }catch(e){
  if(reserved){
   const receipt=a.getFlag(ID,KEY)?.claims?.[receiptKey(scene,spot)];
   try{
    if(receipt?.id===requestId){const completed=completeRecord(record,receipt);await writeResourceRecord(scene,spot,completed);await retireResource(scene,spot,completed);if(result)return result;throw Error("Reward already committed; check your inventory.");}
    else if(snapshot===JSON.stringify(a.toObject()))await writeResourceRecord(scene,spot,{...record,pending:null});
    else throw Error("Character changed during the reserved attempt.");
   }catch(recovery){console.warn(ID,"Shared node claim requires review",scene.name,spot?.name,recovery);throw Error(e.message+" The node may be locked pending GM review; check the inventory before retrying.");}
  }
  throw e;
 }finally{sharedNodeLocks.delete(key);}
}
// Only reservation and settlement are serialized. Separate actors may be
// inside fishing dialogs at the same node without blocking each other.
async function resolveConcurrentFishing(a,scene,id,requester,requestId,options){
 if(activeFishingActors.has(a.uuid)||locks.has(a.uuid)||activeFishingRequests.has(requestId))throw Error("This character is already fishing.");
 activeFishingActors.add(a.uuid);activeFishingRequests.set(requestId,a.uuid);fishingWritesAttempted.delete(a.uuid);
 let spot=null,reserved=false,result=null;
 try{
  spot=checkSpot(a,id,"fishing",scene,requester).spot;
  await recoverResource(scene,spot,resourceRecord(scene,spot,day()));
  const reservation=await serializeFishingRecord(scene.id,async()=>{
   if(activeGM()?.id!==game.user.id)throw Error("GM authority changed.");
   const access=checkSpot(a,id,"fishing",scene,requester);spot=access.spot;
   const record=resourceRecord(scene,spot,day()),capacity=Number(spot.uses??1);
   if(record.used>=capacity)throw Error("This fishing spot is exhausted.");
   if(record.used+fishingReservations(record).length>=capacity)throw Error("All remaining casts are currently reserved by other anglers.");
   const status=gatheringAccess(spot,gatheringContext(a,professionState(a),"fishing",spot,access.centers,scene));
   if(!status.allowed)throw Error(status.reason);
   if(a.getFlag(ID,KEY)?.claims?.[receiptKey(scene,spot)]?.id===requestId)throw Error("This fishing attempt was already completed.");
   await spendGatherTurn(a,scene);
   const next=reserveFishingRecord(record,requestId,a.uuid,capacity);
   reserved=true;await writeResourceRecord(scene,spot,next);return next;
  });
  result=await resolveFishingReward(a,scene,id,requester,requestId,reservation.period,options);
  const completed=await serializeFishingRecord(scene.id,async()=>{
   if(activeGM()?.id!==game.user.id)throw Error("GM authority changed.");
   const receipt=a.getFlag(ID,KEY)?.claims?.[receiptKey(scene,spot)];
   if(receipt?.id!==requestId)throw Error("Missing fishing receipt.");
   const next=settleFishingRecord(resourceRecord(scene,spot,day()),requestId,receipt);
   await writeResourceRecord(scene,spot,next);reserved=false;return next;
  });
  await retireResource(scene,spot,completed);
  return result;
 }catch(error){
  if(reserved&&spot){
   let completed=null;
   try{
    await serializeFishingRecord(scene.id,async()=>{
     if(activeGM()?.id!==game.user.id)throw Error("GM authority changed.");
     const current=resourceRecord(scene,spot,day()),receipt=a.getFlag(ID,KEY)?.claims?.[receiptKey(scene,spot)];
     if(!fishingReservations(current).some(p=>p.id===requestId)){if(receipt?.id===requestId)completed=current;return;}
     const recovery=fishingRecoveryAction(receipt,requestId,fishingWritesAttempted.has(a.uuid));
     if(recovery==="settle"){completed=settleFishingRecord(current,requestId,receipt);await writeResourceRecord(scene,spot,completed);}
     else if(recovery==="release")await writeResourceRecord(scene,spot,settleFishingRecord(current,requestId));
     else throw Error("Fishing reward write started but its receipt could not be verified.");
    });
   }catch(recovery){console.warn(ID,"Fishing reservation requires review",scene.name,spot.name,recovery);throw Error(error.message+" This cast may be reserved pending GM review.");}
   if(completed){await retireResource(scene,spot,completed);if(result)return result;throw Error("Fishing reward already committed; check your inventory.");}
  }
  throw error;
 }finally{activeFishingRequests.delete(requestId);activeFishingActors.delete(a.uuid);fishingWritesAttempted.delete(a.uuid);}
}
async function requestResource(a,id,k,direct=false,options={}){
 ensure(a);requireResourceInventory(a);const scene=canvas.scene;if(!scene)throw Error("Open the resource scene.");
 if(k==="harvesting")requireHarvestPeace(scene);
 const gmUser=activeGM();if(!gmUser)throw Error("An active GM is required to resolve shared gathering.");
 const request=foundry.utils.randomID(24);
 if(game.user.id===gmUser.id)return resolveResource(a,scene,id,k,game.user.id,request,direct,options);
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{pendingHarvest.delete(request);reject(Error("No GM response. Check the resource and inventory before trying again."));},k==="fishing"?900000:60000);
  pendingHarvest.set(request,{resolve,reject,timer,fxId:options.fxId,actor:a.uuid,profession:k});
  game.socket.emit(CHANNEL,{type:"resourceRequest",id:request,user:game.user.id,actor:a.uuid,target:scene.uuid,node:id,profession:k,options});
 });
}
function verifyReservedResource(a,scene,id,k,requester,requestId,period,original){
 if(activeGM()?.id!==game.user.id)throw Error("GM authority changed.");
 const access=checkSpot(a,id,k,scene,requester),current=access.spot,record=resourceRecord(scene,current,day());
 if(nodePeriod(current,day())!==period||(k==="fishing"?!fishingReservations(record).some(p=>p.id===requestId&&p.actor===a.uuid):record.pending?.id!==requestId)||JSON.stringify(current)!==JSON.stringify(original))throw Error("Resource or day changed during gathering. Retry.");
 return current;
}
export async function harvestNearbyPlant(a){
 requireHarvestPeace(canvas?.scene);
 ensure(a);if(!canvas?.scene)throw Error("Open a scene with your character.");
 const scene=canvas.scene.id,s=professionState(a),centers=gatheringCenters(a);if(!centers.length)throw Error("Your character must be on the current scene.");
 const nearby=nearbyHarvestNodes(spots().filter(n=>canDiscoverResource(a,n,centers,canvas.scene,gmDiscoveryInspection(canvas,game.user),s)),n=>gatheringContext(a,s,"harvesting",n,centers)).filter(n=>n.remaining>0);
 if(!nearby.length)throw Error("No plants within gathering range. Move your character closer to a botanical resource, or target a defeated enemy.");
 const rows=nearby.map(entry=>{const n=entry.node,m=n.definition??catalog().materials[n.material]??{};return {...entry,showRank:nodeRankVisible(n,s,game.user.isGM,true),rarity:m.rarity??"common",img:materialIcon(n.material,m)};});
 const choice=await selectGatherNode(a,rows);if(!choice)return;if(canvas.scene?.id!==scene)throw Error("The scene changed. Open Harvest again.");
 if(!rows.some(n=>n.node.id===choice&&n.allowed))throw Error("Invalid resource selection.");
 return gather(a,choice,"harvesting",{direct:true});
}
async function resolveGatherReward(a,scene,id,k,requester,requestId,period,direct){
 return atomic(a,async tx=>{
  if(k==="harvesting")tx.catchProfession="harvesting";
  const {spot,centers}=checkSpot(a,id,k,scene,requester),p=tx.s.learned[k],access=gatheringAccess(spot,gatheringContext(a,tx.s,k,spot,centers,scene,true));
  if(!p||!access.allowed)throw Error(access.reason||"Profession not learned.");
  const rank=rankOf(p.xp,k);
  let quantity,dc=0,total=null,miningResult=null;
  if(k==="harvesting"){
   dc=botanicalDC(spot,rank,p.talents??{});
   if(dc){
    const rolls=await a.rollSkill({skill:"sur",ability:"wis"},{configure:!direct,options:{chooseAbility:false}},{data:{flavor:"Harvest "+spot.name+" — Survival DC "+dc}});
    const roll=Array.isArray(rolls)?rolls[0]:rolls;
    if(!roll||!Number.isFinite(roll.total))throw Error("Harvest cancelled. No attempt spent.");
    total=roll.total;
    verifyReservedResource(a,scene,id,k,requester,requestId,period,spot);
   }
   quantity=botanicalYield(spot,rank,p.talents??{},total).quantity;if(quantity>0&&backgroundId(tx.s)==="farmer"&&Math.random()<.1)quantity++;
   if(quantity>0&&isWoodNode(spot,spot.definition??catalog().materials[spot.material]))quantity=woodYield(true,p.talents,true,quantity);
  }else if(k==="mining"){
   dc=access.dc;const definition=spot.definition??catalog().materials[spot.material];
   if(dc){const rollMining=async()=>{const rolls=await a.rollSkill({skill:"ath",ability:"str"},{configure:false,options:{chooseAbility:false}},{data:{flavor:"Mine "+spot.name+" — Athletics DC "+dc}});const roll=Array.isArray(rolls)?rolls[0]:rolls;if(!roll||!Number.isFinite(roll.total))throw Error("Mining cancelled. No attempt spent.");return roll.total;};total=await rollMining();const key="mining-reroll:"+day();if(total<dc&&miningRank(p.talents,"secondchance")&&!tx.s.claims[key]){tx.s.claims[key]=true;total=await rollMining();}verifyReservedResource(a,scene,id,k,requester,requestId,period,spot);}
   miningResult=miningYield(spot,definition,p.talents,rank,total);quantity=miningResult.quantity;
  }else {const min=positive(spot.minimum??spot.quantity??1,100),max=positive(spot.maximum??min,100);quantity=min+Math.floor(Math.random()*(Math.max(min,max)-min+1))+(has(tx.s,k,"0-0")?1:0)+(has(tx.s,k,"0-3")?1:0);}
  const preserved=k==="mining"?miningResult.preserved:k==="harvesting"&&preserveBotanicalAttempt(p.talents,quantity);
  if(quantity){const definition=spot.definition??catalog().materials[spot.material];grantMaterial(tx,spot.material,quantity,definition??null);discover(tx.s,k,spot.material,definition);if(k==="harvesting"){if(harvestRank(p.talents,"appraisal")&&definition)learnMaterialProperties(tx.s,spot.material,definition);earned(tx.s,k,harvestXP(rank,materialLevel(definition)));}else if(k==="mining"){if(miningRank(p.talents,"appraisal"))learnMaterialProperties(tx.s,spot.material,definition);earned(tx.s,k,miningXP(rank,materialLevel(definition)));}else earned(tx.s,k,5,spot.rank??1);}
  const m=spot.definition??catalog().materials[spot.material],rewards=quantity?[rewardRow(spot.material,m,quantity,materialIcon(spot.material,m??{}))]:[];
  if(k==="harvesting"){const dedicated=isWoodNode(spot,m);if(!dedicated||!quantity){const fuelId=dedicated?"wood":incidentalFuelId(spot,m),fuel=catalog().materials[fuelId],n=woodYield(!!quantity,p.talents);grantMaterial(tx,fuelId,n,fuel);rewards.push(rewardRow(fuelId,fuel,n,materialIcon(fuelId,fuel)));}}
  if(miningResult)for(const extra of miningResult.extras){const material=catalog().materials[extra.id];if(!material)continue;grantMaterial(tx,extra.id,extra.quantity,material);discover(tx.s,k,extra.id,material);if(miningRank(p.talents,"appraisal"))learnMaterialProperties(tx.s,extra.id,material);rewards.push(rewardRow(extra.id,material,extra.quantity,materialIcon(extra.id,material)));}
  verifyReservedResource(a,scene,id,k,requester,requestId,period,spot);
  tx.s.claims[receiptKey(scene,spot)]={id:requestId,spent:!preserved};
  return {quantity,dc,total,preserved,name:m?.name??spot.name,rewards};
 });
}
export async function gather(a,id,k,{direct=false}={}){
 const anchor=gatheringRewardAnchor(a,spots().find(n=>n.id===id&&n.profession===k));
 const result=await requestResource(a,id,k,direct);
 if(result.rewards.length){try{showGatheringRewards(k,result.rewards,{anchor,note:[result.dc?(k==="mining"?"Athletics ":"Survival ")+result.total+" / DC "+result.dc:"",!result.quantity?"Primary material not recovered":"",result.preserved?"Gathering attempt preserved":""].filter(Boolean).join(" · ")});}catch(e){console.warn(ID,"Gathering reward display",e);}}else ui.notifications.info((result.dc?(k==="mining"?"Athletics ":"Survival ")+result.total+" / DC "+result.dc+" — ":"")+"No materials recovered.");
 return result.quantity;
}
function pick(xs){return xs[Math.floor(Math.random()*xs.length)];}
async function resolveFishingReward(a,scene,id,requester,requestId,period,options={}){const {spot}=checkSpot(a,id,"fishing",scene,requester);const table=await ioTable(spot);if(table)return resolvePurchasedFishing(a,scene,id,requester,requestId,period,table,options);let roll;const bobberRolls=[];const result=await atomic(a,async tx=>{tx.catchProfession="fishing";const s=tx.s,p=s.learned.fishing,{spot,centers}=checkSpot(a,id,"fishing",scene,requester);const allowed=gatheringAccess(spot,gatheringContext(a,s,"fishing",spot,centers,scene,true));if(!p||!allowed.allowed)throw Error(allowed.reason||"Fishing is not learned.");const selected=fishingLoadout(fishingInventory(a),s.fishingEquipment),ability=options.ability??"wis",baitId=options.baitId??selected.bait,bait=tx.items.find(i=>i._id===baitId&&fishingBait(i,spot.environment,ability));if((spot.bait!==false||baitId)&&!bait)throw Error("Equip compatible bait in the Fishing profession.");if(ability!=="wis"&&!availableStyles(a,s).some(([k])=>k===ability))throw Error("Fishing style not learned.");resolveFishingLoadout(fishingInventory(a),{tackle:options.tackleId??selected.tackle,rod:options.rodId??selected.rod},ability,spot.tackle);s.fishingEquipment={...selected,bait:bait?._id??"",style:ability,enchantedStyle:enchantedStyle(options.enchantedStyle??s.fishingEquipment?.enchantedStyle)};
 const mod=Number(a.system.abilities[ability]?.mod??0)+fishingTalentBonus(p.talents,{attempt:0,lunker:false,known:false})+(fishingBait(bait,spot.environment,ability)?.check??0);roll=await evaluateFishingRoll("1d20 + @mod",{mod});const total=await applyFishingBobber({total:roll.total,mod,items:tx.items,choose:step=>chooseFishingStep(requester,requestId,step,options.fxId),consume:(item,q)=>tx.take(item,q),roll:async(formula,bonus,label)=>{const extra=await evaluateFishingRoll(formula,{mod:bonus});bobberRolls.push({roll:extra,label});return extra.total;}});let success=total>=Number(spot.dc??10);
 const reroll="fish-reroll:"+day();if(!success&&has(s,"fishing","capstone")&&!s.claims[reroll]){s.claims[reroll]=true;roll=await evaluateFishingRoll("1d20 + @mod",{mod});success=roll.total>=Number(spot.dc??10);}
 verifyReservedResource(a,scene,id,"fishing",requester,requestId,period,spot);s.claims[receiptKey(scene,spot)]={id:requestId,spent:true};
 const baitInfo=fishingBait(bait,spot.environment,ability),baitWear=bait&&success?(backgroundId(tx.s)==="wanderer"&&Math.random()<.1?"Bait preserved":spendFishingBait(tx,bait)):"";if(!success)return {message:"Nothing bites.",success};
 const table=catalog().fishTables[spot.environment??"freshwater"];if(!table?.length)throw Error("Missing fish table.");const material=pick(table),qty=1;grantMaterial(tx,material,qty);discover(s,"fishing",material);earned(s,"fishing",fishingXP(1,rankOf(p.xp,"fishing"),p.talents));
 const log=s.fishLog[material]??={count:0,largest:0,environments:[]};log.count+=qty;log.largest=Math.max(log.largest,Math.round((.5+Math.random()*9.5)*10)/10);if(!log.environments.includes(spot.environment??"freshwater"))log.environments.push(spot.environment??"freshwater");
 let message=catalog().materials[material].name+" ×"+qty;const rewards=[rewardRow(material,catalog().materials[material],qty,materialIcon(material,catalog().materials[material]))];
 const chance=fishingTableBonus(p.talents)/100;
 if(spot.treasure&&Math.random()<chance){grantMaterial(tx,"treasure",1);rewards.push(rewardRow("treasure",catalog().materials.treasure,1,materialIcon("treasure",catalog().materials.treasure)));message+="; Waterlogged Treasure";}
 if(spot.lunker&&Math.random()<Number(spot.lunkerChance??.05)){message+="; Lunker caught!";s.claims["lunker:"+scene.id+":"+spot.id]=true;}
 if(spot.worldfish&&rankOf(p.xp,"fishing")>=35&&!s.claims["worldfish-crystal"]&&Math.random()<.01){const crystal=crystalData("warlock");tx.add(crystal,1);rewards.push(rewardRow("worldfish-crystal",{name:crystal.name,rarity:"legendary"},1,crystal.img));s.claims["worldfish-crystal"]=true;message+="; The Worldfish Ascension Crystal!";}
 if(baitWear)message+=" · "+baitWear;message+=await caughtBaitReward(tx,baitInfo,rewards);return {message,success,rewards};},{fishing:true});try{await postFishingRoll(a,roll,"Fishing");for(const r of bobberRolls)await postFishingRoll(a,r.roll,r.label);await announcement(a,"Fishing",result.message);}catch(e){console.warn(ID,"Fishing completed but chat failed",e);}return result;}
const fishingActors=new Map();
function canCancelFishing(a,node){const s=fishingActors.get(a.uuid);return s?.phase==="waiting"&&s.node===node.id&&s.scene===canvas.scene?.id;}
Hooks.on("canvasTearDown",()=>{for(const session of fishingActors.values())if(session.phase==="waiting")session.cancel?.();});
export async function fish(a,id){
 const spot=spots().find(n=>n.id===id&&n.profession==="fishing");if(!spot)throw Error("Fishing spot unavailable.");
 const current=fishingActors.get(a.uuid);if(current){if(canCancelFishing(a,spot)){current.cancel?.();return null;}throw Error("This character is already fishing.");}
 ensure(a);const scene=canvas.scene;const access=checkSpot(a,id,"fishing",scene,game.user);const status=gatheringAccess(spot,gatheringContext(a,professionState(a),"fishing",spot,access.centers,scene));if(!status.allowed)throw Error(status.reason);
 if(spot.bait!==false&&!fishingInventory(a).some(i=>fishingBait(i,spot.environment)||ingredientMatches("bait",i.flags?.[ID]?.material,materialDefinition(i))&&Number(i.system.quantity)>0))throw Error("Fishing bait required.");
 const session={node:id,scene:scene.id,phase:"setup",cancel:null};fishingActors.set(a.uuid,session);let fxId=null;
 try{
  const anchor=gatheringRewardAnchor(a,spot),preferred=professionState(a).fishingEquipment??{};
  const options=await fishingPrompt(a,spot,preferred,professionState(a),async(baitId,style,magicStyle)=>atomic(a,tx=>{
   const saved=fishingLoadout(fishingInventory(a),tx.s.fishingEquipment);
   if(baitId&&!tx.items.some(i=>i._id===baitId&&fishingBait(i,spot.environment)))throw Error("Selected bait is unavailable.");
   tx.s.fishingEquipment={...saved,bait:baitId,style,enchantedStyle:enchantedStyle(magicStyle)};
  },{fishing:true}));if(!options||session.reset)return null;
  if(canvas.scene?.id!==session.scene)throw Error("Fishing scene changed.");
  const saved=fishingLoadout(fishingInventory(a),preferred),selection={tackle:options.tackleId??saved.tackle,rod:options.rodId??saved.rod};
  const visual=options.interactive?resolveFishingLoadout(fishingInventory(a),selection,options.ability,spot.tackle).visual:fishingSpecialRod(a.items.get(saved.rod||""))??fishingTackle(a.items.get(saved.tackle||""));
  const baitVisual=fishingBait(a.items.get(options.baitId),spot.environment,options.ability)?.tinker??"";
  fxId=beginFishingFX(anchor,spot,fishingRodKey(visual,options.ability),options.ability,baitVisual,options.enchantedStyle);
  fishingFX(fxId,"cast");
  ui.notifications.info("Waiting for a bite. Click the same fishing spot again to reel in.");
  if(session.reset||!await waitForBite(session)){fishingFX(fxId,"empty");return null;}
  if(canvas.scene?.id!==session.scene)throw Error("Fishing scene changed.");
  let result;try{result=await requestResource(a,id,"fishing",true,{...options,fxId});}catch(error){await finishFishingRetrieval(fxId,"empty");throw error;}
  if(result.fishing){await fishingResultDialog(result,fxId);return result;}
  if(result.success){await fishingBiteCue(fxId);await finishFishingRetrieval(fxId,"splash");await foundry.applications.api.DialogV2.prompt({classes:["ts-holographic-dialog"],window:{title:"Fishing Result"},content:'<section class="ts-fishing-panel"><p>'+esc(result.message)+"</p></section>",ok:{label:"Continue",callback:()=>true},rejectClose:false});try{showGatheringRewards("fishing",result.rewards,{anchor,sound:options.ability!=="cha",note:result.message.includes("Lunker sighted")?"Lunker sighted!":""});}catch(e){console.warn(ID,"Fishing reward display",e);}}
  else{await foundry.applications.api.DialogV2.prompt({classes:["ts-holographic-dialog"],window:{title:"Fishing Result"},content:'<section class="ts-fishing-panel"><p>'+esc(result.message)+"</p></section>",ok:{label:"Continue",callback:()=>true},rejectClose:false});fishingFX(fxId,"empty");}
  return result;
 }finally{session.cancel?.();fishingFX(fxId,"end");fishingActors.delete(a.uuid);}
}
export async function rewardLunker(a){gm();return atomic(a,tx=>{if(!tx.s.learned.fishing)throw Error("Learn Fishing first.");if(tx.s.claims["harpooner-crystal"])throw Error("Legendary lunker reward already claimed.");tx.catchProfession="fishing";tx.add(crystalData("fighter"),1);earned(tx.s,"fishing",25);tx.s.claims["harpooner-crystal"]=true;});}
export async function finishContract(a,id){gm();return atomic(a,tx=>{const c=catalog().contracts[id];if(!c||!tx.s.learned[c.profession])throw Error("Profession not learned.");if(tx.s.contracts[id])throw Error("Contract already completed.");let need=positive(c.quantity);const items=tx.items.filter(i=>c.material?ingredientMatches(c.material,i.flags?.[ID]?.material,materialDefinition(i)):i.flags?.[ID]?.craftedRecipe===c.recipe);for(const i of items){const n=Math.min(need,Number(i.system.quantity??0));if(n>0){tx.take(i,n);need-=n;}if(!need)break;}if(need)throw Error("Contract supplies missing.");tx.s.contracts[id]=true;earned(tx.s,c.profession,c.xp??20);});}
const opt=(v,n)=>'<option value="'+esc(v)+'">'+esc(n)+'</option>';
const select=(name,rows)=>'<select name="'+name+'">'+rows.map(([v,n])=>opt(v,n)).join("")+'</select>';
async function prompt(title,content,fields,label="Confirm",width=null){return foundry.applications.api.DialogV2.wait({window:{title},...(width?{position:{width}}:{}),content,buttons:[{action:"ok",label,callback:(event,button)=>Object.fromEntries(fields.map(k=>[k,button.form.elements[k].value]))}],close:()=>null});}
async function jsonEditor(title,value,save){const r=await prompt(title,'<textarea name="json" style="width:100%;height:430px;font-family:monospace">'+esc(JSON.stringify(value,null,2))+'</textarea>',["json"],"Save");if(r)await save(JSON.parse(r.json));}
function validateConfig(c){if(!c||typeof c!=="object"||Array.isArray(c))throw Error("Expected configuration object.");for(const key of ["professions","materials","profiles","recipes","fishTables","contracts"])if(c[key]&&(typeof c[key]!=="object"||Array.isArray(c[key])))throw Error("Invalid "+key);if(c.craftLimit!==undefined)positive(c.craftLimit,15);const combined={...defaults(),...c};let known;for(const [id,r] of Object.entries(combined.recipes)){if(!combined.professions[r.profession]||!r.name||!r.output||!r.ingredients||!Number.isFinite(r.minutes)||r.minutes<0)throw Error("Invalid recipe "+id);positive(r.rank,50);for(const [k,n] of Object.entries(r.ingredients)){if(!k.startsWith("tag:")&&!combined.materials[k]&&!(known??=knownMaterials())[k])throw Error("Unknown ingredient "+k);if(k.startsWith("tag:")){const [,tag,min,...rest]=k.split(":");if(!tag||rest.length||min&&!MATERIAL_TIERS.includes(min))throw Error("Invalid ingredient tag "+k);}positive(n);}}return c;}
export async function gmAction(a,action){gm();const globalActions=new Set(["professiontrainer","lootpreview","fishingnodes","fishcatalogexport","harvestbestiary","creaturematerials","reviewharvest","harvestpreview","station","createstation","safearea","config","spots","botanical","miningnodes","crystals","iocrystals","packs"]);if(!globalActions.has(action)){ensure(a);if(a.getFlag(ID,"draft"))throw Error("Select a completed character.");}const c=catalog(),s=a?professionState(a):null;if(action==="professiontrainer")return configureProfessionTrainer(c);if(action==="resetfishing")return resetFishingState(a);if(action==="fishingtrainer")return trainFishing(a);if(action==="resetcooking")return resetCookingTalents(a);if(action==="lootpreview")return showHarvestBestiary("loot");if(action==="harvestbestiary")return showHarvestBestiary();if(action==="creaturematerials")return exportCreatureMaterials();if(action==="reviewharvest")return reviewHarvestClaim();if(action==="harvestpreview"){const report=inspectHarvestTarget();await foundry.applications.api.DialogV2.prompt({window:{title:"Harvest Preview — "+report.creature.name},content:"<p>"+esc(report.creature.type)+" · CR "+esc(report.creature.cr??"unavailable")+" · "+esc(report.creature.size)+" · Harvests "+report.harvestsUsed+"/"+(report.harvestLimit??"one per character")+" · v"+esc(report.version)+"</p><ul>"+report.materials.map(m=>"<li>"+esc(m.name)+" · "+esc(m.rarity)+"</li>").join("")+"</ul>",ok:{label:"Close",callback:()=>true},rejectClose:false});return;}if(action==="station")return configureCraftingStation();if(action==="createstation")return createStationTile();if(action==="miningnodes")return editMiningNodes(c.materials);if(action==="fishingnodes")return editFishingNodes(c.fishTables);if(action==="fishcatalogexport")return exportFishCatalog(c);if(action==="safearea")return configureSafeArea();if(action==="config")return jsonEditor("Profession Catalog — JSON Editor",c,v=>game.settings.set(ID,CFG,validateConfig(v)));if(action==="botanical")return editBotanicalNodes();if(action==="spots"){if(!canvas.scene)throw Error("Open a scene first.");return jsonEditor("Legacy Scene Resource Nodes",legacySpots(),async v=>{if(!Array.isArray(v))throw Error("Expected a list of nodes.");const ids=new Set();for(const n of v){if(!n.id||ids.has(n.id)||!n.name||!c.professions[n.profession])throw Error("Each spot needs a unique id, name and profession.");ids.add(n.id);if(n.profession==="fishing"){if(!c.fishTables[n.environment??"freshwater"])throw Error("Unknown fishing environment.");}else if(!c.materials[n.material])throw Error("Unknown node material.");else if(n.profession==="mining"&&!miningNodeMaterial(n.material,c.materials[n.material]))throw Error("Mining deposits cannot contain gemstones as their primary material.");positive(n.uses??1,100);positive(n.rank??1,10);}await canvas.scene.setFlag(ID,SPOTS,v);});}if(action==="iocrystals")return syncPurchasedFishingCrystals({force:true});if(action==="crystals")return buildFishingAscensions();if(action==="lunker")return rewardLunker(a);if(action==="complete")return completeDueProjects(a);
 if(action==="harvest")return harvestTarget(a);
 if(action==="packs"){const result=await buildProfessionPacks();if(result.missing.length)await showProfessionPackReport(result);return result;}
 if(action==="installharvest")return installHarvestAbility(a);
 if(action==="train"){const v=await prompt("Train Profession",select("id",Object.entries(c.professions).filter(([k])=>!s.learned[k]).map(([k,d])=>[k,d.name])),["id"],"Train");if(v?.id)return learnProfession(a,v.id);}
 if(action==="material"||action==="catalog")return showCentralCatalog(a);
 if(action==="xp"){const v=await prompt("Award Profession XP",select("id",Object.keys(s.learned).filter(k=>c.professions[k]).map(k=>[k,c.professions[k].name]))+'<input name="qty" type="number" value="20" min="1">',["id","qty"]);if(v)return awardProfessionXP(a,v.id,v.qty);}
 if(action==="setxp"){const v=await prompt("Set Profession XP",select("id",Object.keys(s.learned).filter(k=>c.professions[k]).map(k=>[k,c.professions[k].name+" · "+s.learned[k].xp+" PXP"]))+'<label>Total PXP</label><input name="qty" type="number" value="0" min="0" step="1">',["id","qty"],"Set XP");if(v)return setProfessionXP(a,v.id,v.qty);}
 if(action==="teach"){const v=await prompt("Teach Recipe",select("id",Object.entries(c.recipes).filter(([k,r])=>s.learned[r.profession]&&!knowsRecipe(s,k,r)).map(([k,r])=>[k,r.name+" — "+sourceLabel(r)+" · Rank "+r.rank])),["id"]);if(v?.id)return teachRecipe(a,v.id);}
 if(action==="contract"){const v=await prompt("Turn In Contract",select("id",Object.entries(c.contracts).filter(([k,r])=>s.learned[r.profession]&&!s.contracts[k]).map(([k,r])=>[k,r.name])),["id"]);if(v?.id)return finishContract(a,v.id);}
}
const button=(action,label,disabled=false,cls="")=>'<button type="button" data-action="'+esc(action)+'" class="'+cls+'" '+(disabled?"disabled":"")+'>'+esc(label)+'</button>';
const glyph=icon=>'<i class="fas fa-'+esc(icon)+'"></i>';
export function materialUses(id,definition=null){const c=catalog(),m=definition??knownMaterials()[id]??c.materials[id];if(!m)return [];const tags=[...new Set([...(m.tags??[]),...(c.materials[m.baseId??id]?.tags??[])])],material={...m,tags};const uses=Object.entries(c.recipes).filter(([,r])=>Object.keys(r.ingredients).some(k=>ingredientMatches(k,id,material)&&qualityEligible(r,k,material))).map(([id,r])=>({id,name:r.name,profession:r.profession,rank:r.rank}));if(m.rune){const rune=RUNES[m.rune];if(rune)uses.push({name:"Optional "+rune.category+" rune during equipment creation",profession:"enchanting",rank:null});}if(id==="bait"||m.baseId==="bait"||id===GIZZARD_BAIT_ID)uses.push({name:"Fishing at bait-required spots",profession:"fishing",rank:null});return uses;}
function materialPresentation(id,m,state,{revealAll=false}={}){const c=catalog(),uses=materialUses(id,m);return materialInfo(id,m,state,uses.map(u=>c.professions[u.profession]?.name??u.profession),{revealAll});}
export function materialTooltip(item,a){const id=item?.getFlag(ID,"material");if(!id)return null;const m=materialDefinition(item)??{name:item.name,rarity:item.system?.rarity,tags:[]};return materialPresentation(id,m,(a??item.actor??game.user.character)?.getFlag(ID,KEY),{revealAll:game.user.isGM});}
function materialUseHTML(id,m,c){const uses=materialUses(id,m);return '<details class="ts-prof-uses"><summary>Used in '+uses.length+' '+(uses.length===1?'recipe or activity':'recipes or activities')+'</summary>'+uses.map(u=>'<div><b>'+esc(u.name)+'</b> <small>'+esc(c.professions[u.profession]?.name??u.profession)+(u.rank?' · Rank '+u.rank:'')+'</small></div>').join("")+'</details>';}
function advancementNotice(a,g){
 const quests=a.getFlag(ID,"quests")??{},templates=game.settings.get(ID,"questCatalog")??{};
 const matches=q=>q?.type==="profession"&&q.advancement?.profession===g.profession&&Number(q.advancement.rank)===g.rank;
 const q=Object.values(quests).find(matches)??Object.values(templates).find(matches);
 return '<div class="ts-prof-advancement-lock"><i class="fas fa-lock" aria-hidden="true"></i><div><b>Advancement required · Rank '+g.rank+' — '+esc(g.label)+'</b><span>'+esc(q?.title??"Awaiting advancement quest assignment")+'</span><small>Complete the advancement quest to resume earning PXP.</small></div></div>';
}
function professionTabs(key){const c=catalog(),category=c.professions[key]?.category,recipes=(category!=="gather"||key==="mining")&&(category==="craft"||Object.values(c.recipes).some(r=>r.profession===key));return [...(recipes?["Recipes"]:[]),"Talents","Projects","Collection"];}
function defaultProfessionTab(key){return ["harvesting","mining","fishing"].includes(key)?"Talents":professionTabs(key).includes("Recipes")?"Recipes":"Talents";}
// Prefer actual system subtype. Native lookup recipes can display a classification
// without loading a compendium document for every visible recipe card.
const recipeGearTypes={simpleM:"Simple Melee Weapon",simpleR:"Simple Ranged Weapon",martialM:"Martial Melee Weapon",martialR:"Martial Ranged Weapon",light:"Light Armor",medium:"Medium Armor",heavy:"Heavy Armor",shield:"Shield",natural:"Natural Armor",clothing:"Clothing",trinket:"Accessory",ring:"Ring",wand:"Wand",rod:"Rod",potion:"Potion",scroll:"Spell Scroll",food:"Food",poison:"Poison",ammo:"Ammunition"};
const nativeWeaponTypes={dagger:"simpleM",club:"simpleM",greatclub:"simpleM",handaxe:"simpleM",javelin:"simpleM",lighthammer:"simpleM",mace:"simpleM",quarterstaff:"simpleM",sickle:"simpleM",spear:"simpleM",lightcrossbow:"simpleR",crossbowlight:"simpleR",dart:"simpleR",shortbow:"simpleR",sling:"simpleR",battleaxe:"martialM",flail:"martialM",glaive:"martialM",greataxe:"martialM",greatsword:"martialM",halberd:"martialM",lance:"martialM",longsword:"martialM",maul:"martialM",morningstar:"martialM",pike:"martialM",rapier:"martialM",scimitar:"martialM",shortsword:"martialM",trident:"martialM",warpick:"martialM",warhammer:"martialM",whip:"martialM",blowgun:"martialR",handcrossbow:"martialR",crossbowhand:"martialR",heavycrossbow:"martialR",crossbowheavy:"martialR",longbow:"martialR",net:"martialR"};
const nativeArmorTypes={padded:"light",leather:"light",studdedleather:"light",hide:"medium",chainshirt:"medium",scalemail:"medium",breastplate:"medium",halfplate:"medium",ringmail:"heavy",chainmail:"heavy",splint:"heavy",plate:"heavy",shield:"shield"};
export function recipeOutputType(r,data=r.output){
 const o=data??{},key=norm(o.lookup??o.name??r.name),type=o.system?.type?.value;
 if(o.material)return "Material";
 if(r.potionBelt)return "Potion Belt";
 if(r.inventoryBag)return "Storage Bag";
 if(r.runeCategory)return r.runeCategory[0].toUpperCase()+r.runeCategory.slice(1)+" Rune";
 if(o.type==="weapon")return recipeGearTypes[type]??recipeGearTypes[nativeWeaponTypes[key]]??"Weapon";
 if(o.type==="equipment")return recipeGearTypes[type]??recipeGearTypes[nativeArmorTypes[key.replace(/armor$/,"")]]??"Equipment";
 if(o.type==="consumable")return r.meal?"Food":recipeGearTypes[type]??(/potion|elixir|antitoxin/.test(key)?"Potion":/poison|venom/.test(key)?"Poison":"Consumable");
 return o.type?o.type[0].toUpperCase()+o.type.slice(1):"Item";
}
function recipeAvailability(k,r,s,c,inventory,ctx){
 const reason=recipeReason(s,k,r),loc=craftingAccess(r,ctx);let missing="";
 try{allocations(inventory,s,r,1);}catch(e){missing=e.message;
  // Differentiate insufficient stock from a material-level or explicit rarity gate.
  for(const key of Object.keys(r.ingredients)){
   const name=ingredientLabel(key,c.materials),need=recipeCost(s,r,key,1);
   if(missing!=="Insufficient "+name+" of eligible quality.")continue;
   const baseKey=key.startsWith("tag:")?key.split(":").slice(0,2).join(":"):key;
   let all=0,eligible=0;
   for(const item of inventory){const material=materialDefinition(item,c.materials),id=item.flags?.[ID]?.material,q=Math.max(0,Number(item.system?.quantity)||0);if(ingredientMatches(baseKey,id,material))all+=q;if(eligibleIngredient(r,key,item,material))eligible+=q;}
   if(all>=need&&eligible<need){
    const minTier=key.startsWith("tag:")?key.split(":")[2]:null,minimum=recipeMinimum(r);
    const constraints=[minTier?minTier[0].toUpperCase()+minTier.slice(1)+(key.endsWith(":exact")?" only":"+"):null,minimum>0?"Lv. "+minimum+"+":null].filter(Boolean);
    missing=constraints.length?"Need "+ingredientLabel(baseKey,c.materials)+" ("+constraints.join(", ")+")":"Not enough eligible "+name;
   }
   break;
  }
 }
 const blocked=!!(reason||missing||!loc.allowed);
 const status=reason||missing.replace(/^Insufficient (.+?) of eligible quality(?:\..*)?$/,"Missing $1")||(!loc.allowed?(ctx.combat?"In combat":!ctx.safe?"Requires safe area":"Requires station or kit"):(loc.mode==="kit"?"Artisan's Kit":loc.station?.name??"Ready"));
 return {blocked,status};
}
function recipeCard(k,r,s,p,n,c,{blocked,status}){
 const o=r.output??{},m=o.material?c.materials[o.material]:null;
 const art=o.img||(o.material?materialIcon(o.material,m??{}):craftedIcon(r,o));
 const tier=m?.rarity??o.system?.rarity??"common";
 const details=recipeOutputType(r)+' · Rank '+r.rank+' / Suggested character level '+characterLevelBand(r.rank)+(r.specialty!=null?' / '+PROFESSIONS[r.profession].branches[r.specialty].name:'')+(r.constructionAC?' / +'+r.constructionAC+' AC':'')+(recipeMinimum(r)>0?' · Mat. Lv. '+recipeMinimum(r)+'+':'')+(r.runeCategory?' · '+r.runeCategory[0].toUpperCase()+r.runeCategory.slice(1)+' rune':'');
 const ingredients=Object.keys(r.ingredients).map(id=>esc(ingredientLabel(id,c.materials))+' ×'+recipeCost(s,r,id,1)).join(' · ');
 return '<article class="ts-recipe-card" tabindex="0" data-recipe-output="'+esc(k)+'"><div class="ts-recipe-heading"><img'+rarityAttribute(tier)+' src="'+esc(art)+'" alt=""><div><h4>'+esc(r.name)+'</h4><small>'+esc(details)+'</small></div></div><div class="ts-recipe-ingredients">'+ingredients+'</div><div class="ts-recipe-actions"><small class="ts-recipe-status '+(blocked?'blocked':'ready')+'">'+esc(status)+'</small><div>'+button("craft:"+k,"Craft",blocked)+(!r.fishingGear&&bulkRules(p,r,n)?button("bulk:"+k,"Bulk",blocked):"")+'</div></div></article>';
}
const fishingSlotNames={rod:"Special Rod",bait:"Bait"};
const fishingSlotIcons={rod:"fa-fish",bait:"fa-worm"};
function fishingSlotEntry(item,slot){
 if(!item)return null;
 const entry=slot==="tackle"?fishingTackle(item):slot==="rod"?fishingSpecialRod(item):fishingBait(item,"");
 if(!entry)return null;
 const summary=slot==="tackle"?"+"+entry.bonus+" fishing checks":slot==="rod"?"Flash Freeze · "+entry.charges+" charges"+(entry.attuned?"":" · Not attuned"):entry.artificial?entry.durability+"/"+entry.maxDurability+" durability · Fly Fishing only":entry.tinker?"×"+item.system.quantity+" · Tinker Fishing only":entry.caughtBeast?"×"+item.system.quantity+" · +"+entry.check+" fishing checks · +"+(entry.rewardChance*100).toFixed(1)+"% reward chance":"×"+item.system.quantity+(entry.check?" · +"+entry.check+" check":/ Fishing Bait$/i.test(item.name)&&item.name!=="Fishing Bait"?" · Environment bonus":"");
 return {...entry,summary,img:item.img,tier:itemRarity(item)||"common",available:slot==="bait"||entry.attuned};
}
function fishingLoadoutHTML(a,s){
 const saved=fishingLoadout(fishingInventory(a),s.fishingEquipment);
 return '<div class="ts-fishing-loadout" aria-label="Fishing loadout"><span class="ts-fishing-tackle-status" title="Equip Tackle Boxes through the inventory">'+esc(saved.tackle?a.items.get(saved.tackle)?.name??"Tackle Box":"No Tackle Box equipped")+'</span>'+Object.keys(fishingSlotNames).map(slot=>{
  const item=saved[slot]?a.items.get(saved[slot]):null,entry=fishingSlotEntry(item,slot);
  const empty=slot==="rod"?"Use tackle rod":slot==="bait"?"Choose bait":"Choose tackle";
  const hint=entry?entry.name+" — "+entry.summary+" · Click to change":fishingSlotNames[slot]+" — "+empty;
  return '<button type="button" class="ts-fishing-slot'+(entry?" equipped":"")+(entry&&!entry.available?" unavailable":"")+'" data-action="fishing-slot:'+slot+'" title="'+esc(hint)+'" aria-label="'+esc(hint)+'"><span class="ts-fishing-slot-label">'+esc(fishingSlotNames[slot])+'</span><span class="ts-fishing-slot-icon">'+(entry?'<img'+rarityAttribute(entry.tier)+' src="'+esc(entry.img||"icons/svg/item-bag.svg")+'" alt="">':'<i class="fas '+fishingSlotIcons[slot]+'" aria-hidden="true"></i>')+(slot==="bait"&&entry?'<b class="ts-fishing-slot-count">'+esc(item.system.quantity)+'</b>':"")+'</span><span class="ts-fishing-slot-name">'+esc(entry?.name??empty)+'</span><small>'+esc(entry?(slot==="bait"&&!entry.artificial&&!entry.caughtBeast&&!entry.tinker?"Selected":entry.summary):slot==="rod"?"Optional":"Empty")+'</small></button>';
 }).join("")+'</div>';
}
async function chooseFishingSlot(a,slot){
 if(!Object.hasOwn(fishingSlotNames,slot))throw Error("Invalid fishing equipment slot.");
 if(fishingActors.has(a.uuid))throw Error("Finish your current cast before changing fishing equipment.");
 const current=fishingLoadout(fishingInventory(a),professionState(a).fishingEquipment)[slot];
 const entries=fishingInventory(a).map(i=>fishingSlotEntry(i,slot)).filter(Boolean).sort((x,y)=>Number(y.available)-Number(x.available)||(y.bonus??0)-(x.bonus??0)||x.name.localeCompare(y.name));
 const row=(entry)=>'<label class="ts-fishing-picker-row'+(entry.available?"":" unavailable")+'"><input type="radio" name="fishingItem" value="'+esc(entry.id)+'" '+(entry.id===current&&entry.available?"checked":"")+' '+(entry.available?"":"disabled")+'>'+(entry.img?'<img'+rarityAttribute(entry.tier)+' src="'+esc(entry.img)+'" alt="">':'<span class="ts-fishing-picker-empty"><i class="fas fa-ban" aria-hidden="true"></i></span>')+'<span><b>'+esc(entry.name)+'</b><small>'+esc(entry.summary)+'</small></span></label>';
 const clear={id:"",name:slot==="rod"?"Use tackle rod":"Unequip "+fishingSlotNames[slot].toLowerCase(),summary:slot==="rod"?"No special rod ability":"Leave this slot empty",available:true};
 const picked=await foundry.applications.api.DialogV2.wait({classes:["ts-holographic-dialog"],window:{title:"Equip "+fishingSlotNames[slot]},position:{width:380},content:'<section class="ts-fishing-picker">'+row(clear)+entries.map(row).join("")+(entries.length?"":"<p>No matching items in your inventory.</p>")+'</section>',buttons:[{action:"equip",label:"Equip",callback:(_e,b)=>b.form.querySelector('input[name="fishingItem"]:checked')?.value??null},{action:"cancel",label:"Cancel",callback:()=>null}],close:()=>null});
 if(picked===null)return;
 if(fishingActors.has(a.uuid))throw Error("Finish your current cast before changing fishing equipment.");
 await atomic(a,tx=>{
  const saved=fishingLoadout(fishingInventory(a),tx.s.fishingEquipment);
  if(picked){const item=tx.items.find(i=>i._id===picked),entry=fishingSlotEntry(item,slot);if(!entry?.available)throw Error("Fishing equipment unavailable or not attuned.");}
  tx.s.fishingEquipment={...saved,style:tx.s.fishingEquipment?.style??"wis",enchantedStyle:enchantedStyle(tx.s.fishingEquipment?.enchantedStyle),[slot]:picked};
 },{fishing:true});
}
async function trainFishing(a){
 gm();ensure(a);const s=professionState(a);if(!s.learned.fishing)throw Error("Learn Fishing first.");
 const offers=FISHING_TRAINING.map(e=>({e,o:trainingOffer(s,e,a.items)})).filter(x=>!x.o.reason);
 if(!offers.length){ui.notifications.info("No new fishing training is available at this rank.");return;}
 const v=await prompt("Fishing Trainer · "+a.name,'<p>Confirm the character has visited the appropriate trainer and meets the source requirements. Advanced styles and GM-resolved techniques require manual adjudication.</p>'+select("lesson",offers.map(({e,o})=>[e.id,e.name+" · "+(e.kind==="technique"?["","Novice","Adept","Expert"][o.next]+" · ":"")+o.cost+" gp · "+(e.environment||"Any trainer")+(e.requirement?" · "+e.requirement:"")])),["lesson"],"Review Lesson",520);
 if(!v)return;const e=FISHING_TRAINING.find(x=>x.id===v.lesson);if(!e)throw Error("Unknown lesson.");
 const offer=trainingOffer(professionState(a),e,a.items);if(offer.reason)throw Error(offer.reason);
 if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Confirm Fishing Training"},content:"<p>Teach "+esc(e.name)+" for "+offer.cost+" gp?</p><p>"+esc([e.environment,e.requirement,e.manual?"Manual resolution":"Automatic"].filter(Boolean).join(" · "))+"</p>"}))return;
 await atomic(a,tx=>{const o=trainingOffer(tx.s,e,tx.items);if(o.reason||o.next!==offer.next||o.cost!==offer.cost)throw Error("Training offer changed.");tx.payGold(o.cost);tx.s.fishingTraining??={};tx.s.fishingTraining[e.id]=o.next;});
 ui.notifications.info(a.name+" learned "+e.name+".");
}
function renderProf(w){const a=w.actor,s=professionState(a),c=catalog(),d=c.professions[w.selected],p=s.learned[w.selected],tabs=professionTabs(w.selected);if(!tabs.includes(w.tab))w.tab=defaultProfessionTab(w.selected);
 const nav=["craft","gather","secondary"].map(cat=>'<h4>'+({craft:"Crafting",gather:"Gathering",secondary:"Secondary"}[cat])+'</h4>'+Object.entries(c.professions).filter(([k,d])=>d.category===cat).map(([k,d])=>'<button type="button" data-action="select:'+esc(k)+'" class="'+(w.selected===k?"active":"")+'">'+glyph(d.icon)+'<span>'+esc(d.name)+'</span><small>'+(s.learned[k]?rankOf(s.learned[k].xp,k):"—")+'</small></button>').join("")).join("");
 let main="";if(!d)main="<p>Select a profession.</p>";else if(!p)main='<h2>'+esc(d.name)+'</h2><p>Not learned · Requires training or a Profession Skill Book.</p>';
 else{const n=rankOf(p.xp,w.selected),thresholds=thresholdsFor(w.selected),next=thresholds[n],previous=thresholds[n-1],gate=pendingAdvancementGate(w.selected,p.xp,advancementQuestRecords(a)),pct=gate||next===undefined?100:Math.max(0,Math.min(100,100*(p.xp-previous)/(next-previous)));main='<div class="ts-prof-heading'+(w.selected==="fishing"?" ts-prof-fishing-heading":"")+'"><div class="ts-prof-summary"><h2>'+glyph(d.icon)+' '+esc(d.name)+'</h2><span>Rank '+n+' · '+professionTitle(n,w.selected)+'</span><span>'+p.xp+(next===undefined?"":"/"+next)+' PXP · '+pointsOf(p,d)+' PTP</span><div class="ts-prof-progress"><b style="width:'+pct+'%"></b></div></div>'+(w.selected==="fishing"?fishingLoadoutHTML(a,s):"")+'</div>'+(gate?advancementNotice(a,gate):"")+'<nav class="ts-prof-tabs">'+tabs.map(tab=>button("tab:"+tab,tab,false,w.tab===tab?"active":"")).join("")+'</nav>'+(w.selected==="fishing"?'<div class="ts-fishing-tab-content">':"");
 if(GATHERING.includes(w.selected)){const k=w.selected;main+='<div class="ts-prof-resource"><b>Search Area</b><small>Nature check · current room during an expedition; outside expeditions '+searchRadius(p,k)+' ft for this resource type.</small>'+button("forage","Search Area")+(manifestTalent(p,k)?button("manifest",MANIFEST_NAMES[k],manifestationUsed(a,k)):"")+'</div>';}
 if(w.selected==="harvesting")main+='<div class="ts-prof-resource"><b>Harvest</b><small>Target a defeated enemy, or clear your targets to gather nearby plants. Move within gathering range first.</small>'+button("harvest","Harvest")+'</div>';
 if(w.selected==="cooking"){const fire=campfireStatus(a);main+='<div class="ts-prof-resource ts-campfire-action"><img src="modules/the-system/assets/professions/cooking-fire.svg" alt=""><div><b>Cooking Fire</b><small>2 fuel materials · reusable Tinderbox · '+esc(fire.quantity)+' fuel available</small><small>'+esc(fire.reason)+'</small></div>'+button("campfire","Place Fire",!fire.allowed)+'</div>';}
 if(w.tab==="Talents"){main+=renderTalentTree(p,d);}
 if(w.tab==="Recipes"){const inventory=accessibleRecipeItems(a.items,inventoryView(a).where,PACKED_KEY,bagsOpen(a)).map(i=>i.toObject()),ctx=sceneContext(a);const rows=Object.entries(c.recipes).filter(([k,r])=>r.profession===w.selected&&knowsRecipe(s,k,r)&&(!w.runeFilter||w.runeFilter==="all"||w.selected!=="enchanting"||r.runeCategory===w.runeFilter));if(w.selected==="enchanting")main+='<nav class="ts-prof-tabs">'+[["all","All"],["weapon","Weapon"],["armor","Armor"],["accessory","Accessory"],["consumable","Consumable"]].map(([k,n])=>button("runefilter:"+k,n,false,(w.runeFilter??"all")===k?"active":"")).join("")+'</nav>';const ordered=recipeListRows(rows,(k,r)=>recipeAvailability(k,r,s,c,inventory,ctx),!!w.craftableFirst);const ready=ordered.filter(row=>!row.availability.blocked).length;
 main+='<nav class="ts-prof-tabs" aria-label="Recipe sorting">'+button("recipesort:default","Default Order",false,!w.craftableFirst?"active":"")+button("recipesort:craftable","Craftable First ("+ready+")",false,w.craftableFirst?"active":"")+'</nav>';
 main+=ordered.length?'<div class="ts-prof-recipes">'+ordered.map(({id,recipe,availability})=>recipeCard(id,recipe,s,p,n,c,availability)).join("")+'</div>':"<p>No known recipes.</p>";}
 if(w.tab==="Projects"){main+='<h3>Crafting Queue</h3>'+(s.projects.length?s.projects.map(q=>'<article class="ts-prof-resource"><b>'+esc(q.name)+' ×'+q.quantity+'</b><small>'+(q.ready<=now()?"Ready":Math.ceil((q.ready-now())/60)+" min remaining")+'</small><small>'+esc(showCraftResult(q.challenge))+'</small>'+button("claim:"+q.id,"Collect",q.ready>now()||!projectStation(a,q))+(q.ready<=now()&&!projectStation(a,q)?'<small>Return to '+esc(q.station?.name??STATION_TYPES[q.profession])+'</small>':"")+'</article>').join(""):"<p>No active projects.</p>");}
 if(w.tab==="Collection"){main+='<h3>Discoveries</h3>'+Object.keys(s.discoveries).filter(k=>k.startsWith(w.selected+":")).map(k=>{const v=s.discoveries[k];if(v?.kind==="recipe")return '<article class="ts-prof-resource"><b>'+esc(v.name)+'</b><small>'+(v.masterwork?"Masterwork discovered":"Discovered")+' · '+v.crafted+' crafted</small></article>';return '<p>'+esc((typeof v==="object"?v.name:null)??c.materials[k.split(":")[1]]?.name??k)+'</p>';}).join("");if(w.selected==="fishing")main+='<h3>Fishing Journal</h3>'+Object.entries(s.fishLog).map(([k,v])=>'<article class="ts-prof-resource"><b>'+esc(v.name??c.materials[k]?.name??k)+'</b><small>'+v.count+' caught · Largest '+v.largest+' lb · '+esc(v.environments.join(", "))+'</small></article>').join("");main+='<h3>Contracts</h3>'+Object.entries(c.contracts).filter(([k,v])=>v.profession===w.selected).map(([k,v])=>'<p>'+esc(v.name)+' · '+(s.contracts[k]?"Complete":v.quantity+" supplies · "+v.xp+" PXP")+'</p>').join("");}
 if(w.selected==="fishing")main+="</div>";
 }
 w.root.innerHTML='<header><span>◆ PROFESSIONS · '+esc(a.name)+'</span><div><button data-action="lock" class="ccs-lock" title="'+(w.root.classList.contains("ccs-locked")?"Unlock window":"Lock window")+'"><i class="fas fa-'+(w.root.classList.contains("ccs-locked")?"lock":"lock-open")+'"></i></button><button data-action="minimize" title="Minimize"><i class="fas fa-minus"></i></button><button data-action="close" title="Close"><i class="fas fa-xmark"></i></button></div></header><div class="ts-prof-layout"><aside>'+nav+'</aside><main'+(w.selected==="fishing"&&p?' class="ts-prof-fishing-main"':"")+'>'+main+'</main></div>';
}
export function openProfessions(a,options={}){ensure(a);const requested=options?.profession,requestedTab=options?.tab;if(requested&&!catalog().professions[requested])throw Error("Unknown profession.");const existing=windows.get(a.uuid);if(existing?.root.isConnected){const root=existing.root;if(requested){if(existing.busy)throw Error("Finish the current profession action first.");existing.selected=requested;existing.tab=professionTabs(requested).includes(requestedTab)?requestedTab:defaultProfessionTab(requested);existing.runeFilter="all";renderProf(existing);}root.classList.remove("collapsed");raiseModuleWindow(root);return root;}const root=document.createElement("section");root.className="ccs-cs ts-prof-window";root.style.left=Math.max(0,(innerWidth-840)/2)+"px";root.style.top=Math.max(0,(innerHeight-620)/2)+"px";document.body.append(root);const learned=professionState(a).learned,selected=requested??(Object.keys(catalog().professions).find(k=>learned[k]&&catalog().professions[k].category==="craft")??"harvesting");const w={root,actor:a,selected,tab:professionTabs(selected).includes(requestedTab)?requestedTab:defaultProfessionTab(selected)};windows.set(a.uuid,w);root.classList.toggle("ccs-locked",!!game.settings.get(ID,"windowLocks").professions);renderProf(w);registerWindow(root,"professions",{actor:a});installProfessionTalentTips(root);installRecipeOutputTips(root,async id=>{
 const c=catalog(),r=c.recipes[id];if(!r)return null;
 if(r.output.material){const m=c.materials[r.output.material];if(!m)return null;return {name:m.name,img:r.output.img??materialIcon(r.output.material,m),rarity:m.rarity,quantity:r.output.qty??1,type:"Material",material:materialInfoHTML(materialPresentation(r.output.material,enrichMaterial(edibleMaterial(m)),professionState(a),{revealAll:game.user.isGM}),{heading:false})};}
 const {data,qty}=await outputData(r);const sys=data.system??{},tier=itemRarity(data,true)||"common";
 const stats=[];if(data.type==="equipment"&&Number(sys.armor?.value)>0)stats.push("AC "+sys.armor.value);if(sys.attunement==="required")stats.push("Requires attunement");
 if(data.type==="weapon"){const formula=damageFormula(sys.damage?.base),versatile=damageFormula(sys.damage?.versatile);if(formula)stats.push(formula+" damage");if(versatile)stats.push(versatile+" two-handed");}
 return {name:data.name??r.name,img:data.img??r.output.img,rarity:tier,color:RARITY_COLORS[tier],quantity:qty,type:recipeOutputType(r,data),description:r.meal?mealDescription(r.meal):sys.description?.value,stats,variable:!!r.meal||!!outputCategory(r)};
 });
 root.addEventListener("pointerdown",e=>{const header=e.target.closest("header");if(e.button!==0||!header||root.classList.contains("ccs-locked")||e.target.closest("button"))return;const box=root.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;header.setPointerCapture(e.pointerId);const move=e=>{root.style.left=Math.max(0,Math.min(windowViewport(root).innerWidth-100,e.clientX-x))+"px";root.style.top=Math.max(0,Math.min(windowViewport(root).innerHeight-35,e.clientY-y))+"px";};header.addEventListener("pointermove",move);header.addEventListener("lostpointercapture",()=>header.removeEventListener("pointermove",move),{once:true});});
 root.addEventListener("click",async e=>{const b=e.target.closest("button[data-action]");if(!b||b.disabled)return;const [op,...parts]=b.dataset.action.split(":"),k=parts.join(":");if(op==="close"){root.remove();windows.delete(a.uuid);return;}if(op==="minimize"){root.classList.toggle("collapsed");return;}if(op==="lock"){root.classList.toggle("ccs-locked");const locked=root.classList.contains("ccs-locked");b.title=locked?"Unlock window":"Lock window";b.innerHTML='<i class="fas fa-'+(locked?"lock":"lock-open")+'"></i>';await game.settings.set(ID,"windowLocks",{...game.settings.get(ID,"windowLocks"),professions:locked});return;}if(op==="select"){w.selected=k;w.tab=defaultProfessionTab(k);w.runeFilter="all";renderProf(w);return;}if(op==="tab"){if(professionTabs(w.selected).includes(k))w.tab=k;renderProf(w);return;}if(op==="runefilter"){w.runeFilter=k;renderProf(w);return;}if(op==="recipesort"){w.craftableFirst=k==="craftable";renderProf(w);return;}if(w.busy)return;w.busy=true;b.disabled=true;try{if(op==="fishing-slot")await chooseFishingSlot(a,k);if(op==="campfire")await placeCookingFire(a);if(op==="forage")await useForaging(a,w.selected);if(op==="manifest")await useForaging(a,w.selected,"manifest");if(op==="harvest")await harvestTarget(a);if(op==="talent")await buyProfessionTalent(a,w.selected,k);if(op==="craft"){const v=await craftingPrompt(a,k);if(v){await craftRecipe(a,k,v.qty,chosenRunes(v),v.quality,false,craftOptions(v));w.tab="Recipes";}}if(op==="bulk"){const v=await craftingPrompt(a,k,true);if(v){await craftRecipe(a,k,v.qty,chosenRunes(v),v.quality,true,craftOptions(v));w.tab="Recipes";}}if(op==="claim")await claimProject(a,k);if(op==="node")await (w.selected==="fishing"?fish(a,k):gather(a,k,w.selected));}catch(err){console.error(ID,err);ui.notifications.error(err.message);}finally{w.busy=false;if(root.isConnected)renderProf(w);}});return root;}
export function toggleProfessions(a){const w=windows.get(a.uuid);if(w?.root.isConnected){w.root.remove();windows.delete(a.uuid);}else return openProfessions(a);}
export function inspectHarvestTarget(){gm();const targets=[...game.user.targets];if(targets.length!==1||targets[0].actor?.type!=="npc")throw Error("Target exactly one NPC.");const target=targets[0],info=creatureInfo(target),materials=creatureMaterials(target).map(({id,material,rule})=>({id,name:material.name,rarity:material.rarity,origin:material.origin??null,tags:material.tags,quantity:rule.quantity,families:material.families,properties:material.craftProperties,foodBonuses:material.foodBonuses}));const access=harvestAccess(tokenDoc(target).getFlag(ID,"harvested"),info.size);const result={harvestsUsed:access.state.claims.length,harvestLimit:Number.isFinite(access.limit)?access.limit:null,version:game.modules.get(ID).version,creature:info,materials};console.log(ID,"Harvest preview",result);console.table(materials);return result;}
const lootReceipt=id=>"loot-receipt:"+id;
const corpseLoot=createCorpseLoot({
 catalog,bestiary:bestiaryState,runes:RUNES,material:materialData,recipe:id=>recipeBook(id,catalog().recipes[id],catalog()),
 rune:async id=>{const r=RUNES[id];if(!r)throw Error("Unknown rune.");return r.category==="consumable"?(await outputData(catalog().recipes["create-rune-"+id])).data:materialData(runeMaterialId(id));},
 crafted:async id=>{const r=catalog().recipes[id];if(!r)throw Error("Unknown crafted item.");const out=await outputData(r);out.data.flags??={};out.data.flags[ID]??={};out.data.flags[ID].craftedRecipe=id;return out.data;},
 native:async (name,type)=>{
  const lookup=async(name,type)=>{for(const t of [...new Set([type,...(type==="weapon"?[]:["loot","equipment","consumable","container","tool"])])]){try{return await nativeItem(name,t);}catch{}}throw Error("Missing installed 2014 loot item: "+name);};
  const data=await resolveNativeLoot(name,type,{packs:[...game.packs],lookup,createScroll:spell=>CONFIG.Item.documentClass.createScrollFromCompendiumSpell(spell.uuid,{dialog:false,explanation:"reference",level:spell.system.level}),normalize:data=>normalizePackData(data,copy)});
  if(["weapon","equipment"].includes(data.type)){data.system.equipped=false;data.system.attuned=false;}return data;
 },
 clean:data=>validateProfessionItem(normalizePackData(data,copy)),
 receipt:(a,id)=>!!a.getFlag(ID,KEY)?.claims?.[lootReceipt(id)],
 grant:(a,row,q,id,exact=false)=>atomic(a,tx=>{if(tx.s.claims[lootReceipt(id)])throw Error("This loot transfer was already received.");if(row.kind==="currency")tx.credit(row.currency,q);else if(exact&&!inventoryStackKey(row.item)){const data=copy(row.item);delete data._id;delete data.id;data.system.quantity=q;if(data.flags?.[ID]){delete data.flags[ID].inventoryLocation;delete data.flags[ID].inventoryBagEquipped;delete data.flags[ID].inventoryBagSlot;delete data.flags[ID].inventoryBaseBackpack;}tx.creates.push(data);}else tx.add(copy(row.item),q);tx.s.claims[lootReceipt(id)]=true;}),
 debit:(a,itemId,q,snapshot,id)=>atomic(a,tx=>{if(tx.s.claims[lootReceipt(id)])throw Error("This drop was already completed.");const source=tx.items.find(i=>i._id===itemId);if(!canDropItem(source,tx.items)||JSON.stringify(source)!==JSON.stringify(snapshot))throw Error("Inventory changed. Retry the drop.");tx.take(source,q);tx.s.claims[lootReceipt(id)]=true;}),
 harvestAccess:(corpse,a)=>harvestBlocked(corpse.parent)?{allowed:false,reason:combatHarvestMessage}:harvestAccess(corpse.getFlag(ID,"harvested"),creatureInfo(corpse).size,a?.baseActor?.uuid??a?.uuid),
 harvest:(a,doc)=>harvestCorpse(a,doc,true),
 reward:(a,row)=>{try{showGatheringRewards("loot",[row],{anchor:gatheringRewardAnchor(a)});}catch(e){console.warn(ID,"Loot reward display",e);}}
});
export function isRawFood(item){return !!item?.getFlag(ID,"material")&&isRawEdible(materialDefinition(item));}
export async function eatRawMaterial(item){
 const a=item?.actor;ensure(a);
 if(!item.isOwner||!isRawFood(item))throw Error("Only edible raw materials can be eaten.");
 const yes=await foundry.applications.api.DialogV2.confirm({window:{title:"Eat "+item.name},content:"<p>Consume one raw material to learn its first property, if it has one, and gain "+foodBaselineHP(itemRarity(item,true))+" temporary HP (does not stack). This does not grant cooked meal buffs.</p>"});
 if(!yes)return false;
 const result=await atomic(a,tx=>{
  const source=tx.items.find(i=>i._id===item.id),id=source?.flags?.[ID]?.material,definition=source&&materialDefinition(source);
  if(!id||!isRawEdible(definition))throw Error("Food is no longer available.");
  const discovered=learnFirstMaterialProperty(tx.s,id,definition);
  tx.grantTempHP(foodBaselineHP(definition.rarity));tx.take(source,1);return {name:source.name,discovered};
 });
 ui.notifications.info(result.discovered?"Discovered: "+result.discovered.label:"Consumed "+result.name+". No new property discovered.");
 return true;
}
async function interactCraftingStation(a,node){
 ensure(a);const doc=await fromUuid(node.uuid);
 const current=()=>{const station=sceneContext(a).stations.find(s=>s.id===node.uuid&&s.scene===canvas.scene?.id);if(!doc||doc.parent?.id!==canvas.scene?.id||doc.hidden&&!game.user.isGM||!station)throw Error("Move within range of the crafting station.");return station;};
 const getOptions=station=>stationOptions(station.type,catalog().professions,professionState(a).learned,k=>professionTabs(k).includes("Recipes"));
 const station=current(),options=getOptions(station);
 if(!options.length)throw Error("No recipe professions are available at this station.");
 const open=key=>{if(!getOptions(current()).some(o=>o.key===key))throw Error("This station no longer supports that profession.");return openProfessions(a,{profession:key,tab:"Recipes"});};
 closeStationPicker();
 if(options.length===1)return open(options[0].key);
 return chooseStationProfession(doc,station,options,open);
}
function registerProfessionAPI(){const module=game.modules.get(ID);Object.assign(module.api??={},{inventorySafe:sceneContext,inventoryProfessionBusy:a=>locks.has(a.uuid),dungeonGatherBusy:(a,scene)=>locks.has(a.uuid)||activeFishingActors.has(a.uuid)||[...sharedNodeLocks].some(key=>key.startsWith(scene.id+":")),dropItem:corpseLoot.dropItem,canDropItem:corpseLoot.canDropItem,isRawFood,eatRawMaterial,isPreparableFish:item=>!!fishPreparation(item),prepareFish,useMeal:item=>{const meal=isMeal(item,catalog().recipes);return meal?eatMeal(item,meal):false;},isMeal:item=>!!isMeal(item,catalog().recipes),openProfessions,toggleProfessions,gmAction,fullMaterialCatalog,showCentralCatalog,professionState,initializeProfessions,initializeBackgroundTraining,installHarvestAbility,learnProfession,maxProfessions,grantUniversalKit,useProfessionBook,buyProfessionTalent,resetCookingTalents,awardProfessionXP,setProfessionXP,teachRecipe,giveMaterial,craftRecipe,claimProject,harvestEncounter,harvestTarget,harvestNearbyPlant,useForaging,gatheringActions,completeDungeonForaging,reviewHarvestClaim,placeCookingFire,gather,fish,rewardLunker,finishContract,buildFishingAscensions,buildProfessionPacks,exportCreatureMaterials,inspectHarvestTarget,showHarvestBestiary,materialUses,materialTooltip,configureCraftingStation,configureSafeArea,createStationTile,editMiningNodes:()=>editMiningNodes(catalog().materials),shatterRune,recipeProfession:id=>catalog().recipes[id]?.profession});}
registerMealHooks(()=>catalog().recipes);
Hooks.once("init",()=>{game.settings.register(ID,BESTIARY_SETTING,{scope:"world",config:false,type:Object,default:{records:{},overrides:{},lootOverrides:{}}});game.settings.register(ID,CFG,{scope:"world",config:false,type:Object,default:{},onChange:()=>{catalogCache=undefined;for(const w of windows.values())queueProfRender(w);}});registerProfessionAPI();});
Hooks.once("ready",()=>{registerProfessionAPI();if(game.user.id===activeGM()?.id)syncPurchasedFishingCrystals().catch(e=>{console.error(ID,"Fishing crystal sync",e);ui.notifications.warn("Fishing crystals: "+e.message);});repairCraftedRarities().catch(e=>console.warn(ID,"Crafted rarity recovery",e)).then(()=>refreshProfessionArtwork()).catch(e=>console.warn(ID,"Profession artwork refresh",e));repairCraftedWeaponRanks().catch(e=>console.warn(ID,"Crafted weapon repair",e));repairFishArtwork().catch(e=>console.warn(ID,"Fish artwork repair",e));corpseLoot.install();installResourceMarkers({nodes:spots,state:professionState,used:usedNode,corpseAvailable:corpseLoot.markerAvailable});installDiscoveryGMClicks({nodes:spots,used:usedNode,state:professionState});installRuneFX();installFishingFX();prepareSharedResources().catch(e=>console.warn(ID,"Shared resource migration",e));migrateDefaultNodeArt(catalog().materials).catch(e=>console.warn(ID,"Resource marker migration",e));repairExistingShatterEffects().catch(e=>console.warn(ID,"Shatter Rune effect repair",e));installGatherClicks({cancelFishing:canCancelFishing,specialAt:(a,point)=>hitGuildObelisk(a,point)??hitTravelObelisk(a,point)??corpseLoot.hit(a,point)??hitShop(a,point)??hitPuzzle(a,point)??hitProfessionTrainer(a,point)??hitCraftingStation(a,point,sceneContext),special:(a,node)=>node.profession==="guildObelisk"?interactGuildObelisk(a,node):node.profession==="quickTravel"?interactTravelObelisk(a,node):node.profession==="shop"?interactShop(a,node):node.profession==="puzzle"?interactPuzzle(a,node):node.profession==="trainer"?interactProfessionTrainer(a,node):node.profession==="craftingStation"?interactCraftingStation(a,node):corpseLoot.interact(a,node),nodes:a=>spots().filter(n=>canDiscoverResource(a,n)),access:(a,n)=>gatheringAccess(n,gatheringContext(a,professionState(a),n.profession,n)),gather:(a,n)=>n.profession==="fishing"?fish(a,n.id):gather(a,n.id,n.profession,{direct:true})});try{game.socket?.on(CHANNEL,professionSocket);}catch(e){console.error(ID,"Profession socket setup failed",e);}if(game.user.id===activeGM()?.id&&PROF_PACKS.some(([name])=>!game.packs.get("world."+name)))ui.notifications.info("The System: use Build All Compendiums in GM Controls to create any missing profession packs.");});
Hooks.on("dnd5e.preUseActivity",activity=>{const item=activity?.item;if(item?.getFlag(ID,"professionAbility")!=="harvest"||!item.actor)return;harvestTarget(item.actor).catch(e=>ui.notifications.error(e.message));return false;});
Hooks.on("renderApplicationV2",app=>{const i=app.document;if(i?.getFlag?.(ID,"professionAbility")!=="harvest"||!i.actor||!i.isOwner)return;const h=app.element?.querySelector(".window-header");if(!h||h.querySelector(".ts-harvest-action"))return;const b=document.createElement("button");b.type="button";b.className="ts-harvest-action header-control";b.title="Harvest targeted enemy";b.innerHTML='<i class="fas fa-hand"></i>';b.onclick=()=>harvestTarget(i.actor).catch(e=>ui.notifications.error(e.message));h.append(b);});
function queueProfRender(w){if(!w||w.busy||w.renderQueued||!w.root.isConnected)return;w.renderQueued=true;requestAnimationFrame(()=>{w.renderQueued=false;if(w.root.isConnected&&!w.busy)renderProf(w);});}
Hooks.on("updateActor",a=>queueProfRender(windows.get(a.uuid)));
Hooks.on("updateWorldTime",()=>{for(const w of windows.values())if(["Projects","Resources"].includes(w.tab)||GATHERING.includes(w.selected))queueProfRender(w);});
function queueSceneProfessionWindows(){for(const w of windows.values())if(["Recipes","Resources","Projects"].includes(w.tab))queueProfRender(w);}
let professionCombatState=null;
function professionCombatSignature(){
 const c=game.combat,sceneId=canvas.scene?.id;
 // sceneContext only needs to know whether combat has started in this scene.
 // Campfires also check all active combats for this scene.
 return JSON.stringify([sceneId,!!c?.started&&(!c.scene||c.scene.id===sceneId),
  [...(game.combats??[])].some(c=>c.started&&(!c.scene||c.scene.id===sceneId))]);
}
function refreshProfessionCombat(){
 const next=professionCombatSignature();if(next===professionCombatState)return;
 professionCombatState=next;queueSceneProfessionWindows();
}
Hooks.on("canvasReady",()=>{professionCombatState=professionCombatSignature();queueSceneProfessionWindows();});
for(const hook of ["updateTile","updateScene","createTile","deleteTile"])Hooks.on(hook,queueSceneProfessionWindows);
Hooks.on("updateToken",(t,changes)=>{
 if(!tokenPositionOnly(changes)||t.getFlag(ID,STATION_FLAG)||t.getFlag(ID,SAFE_FLAG)){queueSceneProfessionWindows();return;}
 const w=windows.get(t.actor?.uuid);if(w&&["Recipes","Resources","Projects"].includes(w.tab))queueProfRender(w);
});
for(const hook of ["createCombat","updateCombat","deleteCombat"])Hooks.on(hook,refreshProfessionCombat);
for(const hook of ["createItem","updateItem","deleteItem"])Hooks.on(hook,item=>queueProfRender(windows.get(item.parent?.uuid)));
for(const hook of ["createActiveEffect","updateActiveEffect","deleteActiveEffect"])Hooks.on(hook,effect=>queueProfRender(windows.get(effect.parent?.uuid)));
Hooks.on("deleteActor",a=>{windows.get(a.uuid)?.root.remove();windows.delete(a.uuid);});

// Generated world Item packs contain the same flagged documents used by the crafting engine.
const PROF_PACKS=[["ts-prof-materials","The System — Profession Materials"],["ts-prof-training","The System — Profession Skill Books"],["ts-prof-recipes","The System — Profession Recipes"],["ts-prof-crafted","The System — Crafted Items"],["ts-prof-abilities","The System — Profession Abilities"],["ts-prof-kits","The System — Artisan Kits"],...["weapon","armor","accessory","consumable","ancient"].map(k=>["ts-runes-"+k,"The System — "+k[0].toUpperCase()+k.slice(1)+" Runes"]),["ts-recipes-trainer","The System — Trainer Recipes"],["ts-recipes-drop","The System — Dungeon Recipes"]];
function bookData(name,description,payload,rarityValue="uncommon",profession=payload.profession){return {name,type:"consumable",img:payload.kind==="recipe"?recipeIcon(profession):professionBookIcon(profession),system:{type:{value:"other"},quantity:1,rarity:rarityValue,description:{value:description},uses:{max:"1",spent:0,autoDestroy:false}},flags:{[ID]:{consumable:payload}}};}
function packKey(data,key){data.flags??={};data.flags[ID]??={};data.flags[ID].professionPackKey=key;return data;}
function professionBook(k,d){return packKey(bookData("Profession Skill Book: "+d.name,"<p>Learn "+esc(d.name)+" at Rank 1. Crafting professions count toward the crafting profession limit. Does not consume a combat Skill Book slot.</p>",{kind:"profession",profession:k}),"training:"+k);}
function recipeBook(k,r,c){const ingredients=Object.entries(r.ingredients).map(([id,n])=>esc(ingredientLabel(id,c.materials))+" ×"+n).join(", ");return packKey(bookData("Recipe: "+r.name,"<p>"+esc(c.professions[r.profession]?.name)+" · "+esc(recipeOutputType(r))+" · Rank "+r.rank+(recipeMinimum(r)>0?" · Material Lv. "+recipeMinimum(r)+"+":"")+"</p><p>"+ingredients+"</p><p>"+esc(STATION_TYPES[r.profession]??r.profession)+(r.profession==="cooking"?" / Campfire":"")+" or Artisan’s Kit · Safe area</p><p>"+esc(sourceLabel(r))+"</p>",{kind:"recipe",recipe:k,source:recipeSource(r)},recipeSource(r)==="starter"?"common":recipeSource(r)==="drop"?rarity[recipeDropTier(r)]:"uncommon",r.profession),"recipe:"+k);}
// Validate with the installed dnd5e document model before issuing a database operation.
function validateProfessionItem(data){const cls=CONFIG.Item.documentClass;const candidate=new cls(copy(data),{strict:true});if(candidate.invalid)throw Error("Invalid Item data: "+data.name);return projectProfessionItem(data,candidate.toObject());}
function normalizeProfessionItem(data){return normalizePackData(data,copy);}
async function syncProfessionPack(name,label,rows,missing,prune=false){
 let pack=game.packs.get("world."+name),phase="open",wasLocked=true;
 const fail=(where,error,entries=[])=>{missing.push(label+" / "+where+": "+(error?.message??String(error))+(entries.length>1?" ("+entries.map(e=>typeof e==="string"?e:e.name).join(", ")+")":""));console.error(ID,"Profession compendium operation failed",{pack:"world."+name,phase:where,entries,error,stack:error.stack});};
 try{
  if(!pack)pack=await foundry.documents.collections.CompendiumCollection.createCompendium({name,label,type:"Item",package:"world",ownership:{PLAYER:"OBSERVER",ASSISTANT:"OWNER"}});
  if(!pack)throw Error("Could not create "+label);wasLocked=pack.locked;
  phase="read existing items";const existing=await pack.getDocuments(),byKey=new Map(existing.map(i=>[i.getFlag(ID,"professionPackKey"),i])),create=[],update=[];
  for(const source of rows){try{
    const row=validateProfessionItem(normalizeProfessionItem(source));const old=byKey.get(row.flags[ID].professionPackKey);
    if(old){const before=old.toObject();before._id??=old.id;const changes=professionItemPatch(before,row);if(changes)update.push({data:changes,desired:row,name:row.name});}else create.push(row);
   }catch(e){fail("validate "+source.name,e,[source.name]);}}
  const obsolete=prune?existing.filter(i=>{const key=i.getFlag(ID,"professionPackKey");if(!key)return false;const [kind,id]=key.split(":");return ["training","talent","artisan"].includes(kind)&&RETIRED.has(id)||["recipe","crafted"].includes(kind)&&OLD_RECIPES.has(id);}):[];
  if(!create.length&&!update.length&&!obsolete.length)return;
  phase="unlock";if(wasLocked)await pack.configure({locked:false});
  // Save new items separately from updates. An update failure must not stop
  // unrelated new rune packs or delete older entries.
  phase="write generated entries";
  await writeProfessionRows({pack,create,update,ItemClass:Item,keyOf:d=>d?.flags?.[ID]?.professionPackKey,patchOf:professionItemPatch,fail});
  if(obsolete.length){phase="remove retired generated entries";await Item.deleteDocuments(obsolete.map(i=>i.id),{pack:pack.collection});}
 }catch(e){fail(phase,e);}finally{if(pack&&!pack.locked&&wasLocked){try{await pack.configure({locked:true});}catch(e){fail("restore lock",e);}}}
}

const catalogExamples=[{name:"Aurochs",type:"beast",cr:2},{name:"Owlbear",type:"monstrosity",cr:3},{name:"Giant Spider",type:"monstrosity",cr:1},{name:"Black Dragon Wyrmling",type:"dragon",cr:2},{name:"Young Black Dragon",type:"dragon",cr:7},{name:"Adult Black Dragon",type:"dragon",cr:14},{name:"Ancient Black Dragon",type:"dragon",cr:21},{name:"Adult Red Dragon",type:"dragon",cr:17},{name:"Ancient Red Dragon",type:"dragon",cr:24}];
export async function fullMaterialCatalog(){
 gm();const all=knownMaterials(),c=catalog(),pack=game.packs.get("world.ts-prof-materials");
 if(pack)try{for(const item of await pack.getDocuments()){const id=item.getFlag(ID,"material"),m=item.getFlag(ID,"materialDefinition");if(id&&m)all[id]=m;}}catch(error){console.warn(ID,"Material catalog pack read failed",error);ui.notifications.warn("Material compendium could not be read; showing other material sources.");}
 for(const actor of game.actors.filter(a=>a.type==="npc"))for(const {id,material} of creatureMaterials(actor))all[id]=material;
 for(const target of game.user.targets??[])if(target.actor?.type==="npc")for(const {id,material} of creatureMaterials(target))all[id]=material;
 for(const info of [...catalogExamples,...Object.values(bestiaryState().records??{}).map(x=>x.info)])for(const {id,material} of bestiaryRows(info,c,resolvedCreatureProfile(info,c).profile))all[id]??=material;
 return Object.fromEntries(Object.entries(all).map(([id,m])=>[id,{...enrichMaterial(edibleMaterial(m)),img:materialIcon(id,m)}]));
}
export async function showHarvestBestiary(tab="harvesting"){gm();return openHarvestBestiary({
 read:bestiaryState,write:state=>game.settings.set(ID,BESTIARY_SETTING,state),catalog,runes:RUNES,
 resolveLoot:info=>resolveLootBestiary(info,catalog(),bestiaryState(),RUNES),validateLoot:table=>validateLootTable(table,catalog(),RUNES),
 scan:progress=>scanBestiary([...game.packs],game.actors,progress),
 examples:catalogExamples,resolve:info=>resolvedCreatureProfile(info),
 preview:(info,profile)=>bestiaryRows(info,catalog(),profile).map(x=>({...x,stats:harvestStats(x.material,1,{},x.rule)})),
 validate:(info,profile)=>validateBestiaryProfile(profile,catalog(),info),
 targets:()=>[...game.user.targets].filter(t=>t.actor?.type==="npc").map(creatureInfo)
 },tab);}
export async function showCentralCatalog(a){
 gm();const materials=await fullMaterialCatalog(),c=catalog();
 return openCatalogWindow({actor:a,materials,recipes:c.recipes,professions:c.professions,ingredientLabel:k=>ingredientLabel(k,materials),grant:(id,q)=>giveMaterial(a,id,q,materials[id]),teach:id=>teachRecipe(a,id),raise:raiseModuleWindow,foodText:ingredientBonusText});
}

let buildingProfPacks=false;
export async function buildProfessionPacks(){gm();if(buildingProfPacks)throw Error("Profession compendiums are already being built.");buildingProfPacks=true;try{const c=catalog(),missing=[],rows=PROF_PACKS.map(()=>[]);const all=await fullMaterialCatalog();
 for(const [k,m] of Object.entries(all))rows[0].push(packKey(materialData(k,m),"material:"+k));for(const [k,d] of Object.entries(c.professions))if(k!=="harvesting")rows[1].push(professionBook(k,d));for(const [k,r] of Object.entries(c.recipes)){const book=recipeBook(k,r,c);rows[2].push(book);if(recipeSource(r)!=="starter")rows[recipeSource(r)==="trainer"?11:12].push(copy(book));try{const out=await outputData(r);if(r.output.material)continue;out.data.flags??={};out.data.flags[ID]??={};out.data.flags[ID].craftedRecipe=k;out.data.system.quantity=1;rows[3].push(packKey(out.data,"crafted:"+k));}catch(e){missing.push("Crafted Items / "+r.name+": "+(e?.message??String(e)));}}
 rows[4].push(packKey(harvestingAbility(),"ability:harvest"));for(const [k,d] of Object.entries(c.professions)){for(const [i,b] of d.branches.entries())for(const [j,n] of b.nodes.entries())rows[4].push(packKey({name:d.name+": "+n.name,type:"feat",img:professionBookIcon(k),system:{description:{value:"<p>"+(k==="cooking"?"Tier "+n.rank+" · "+n.max+" ranks":"Rank "+n.rank+(n.max>1?" · "+n.max+" ranks":""))+" · "+esc(b.name)+" · 1 PTP</p><p>"+esc(n.description)+"</p><p>Reference item. Learn this talent in the Professions window.</p>"}},flags:{[ID]:{professionTalentReference:{profession:k,talent:talentId(i,j)}}}},"talent:"+k+":"+talentId(i,j)));if(k==="harvesting"||k==="mining")for(const [key,node] of Object.entries(k==="mining"?MINING_NEUTRALS:HARVEST_NEUTRALS))rows[4].push(packKey({name:d.name+": "+node.name,type:"feat",img:professionBookIcon(k),system:{description:{value:"<p>Rank "+node.rank+(node.max>1?" · "+node.max+" ranks":"")+" · 1 PTP per rank</p><p>"+esc(node.description)+"</p>"}},flags:{[ID]:{professionTalentReference:{profession:k,talent:key}}}},"talent:"+k+":"+key));rows[4].push(packKey({name:d.name+": "+d.capstone,type:"feat",img:professionBookIcon(k),system:{description:{value:"<p>Rank "+50+" · 1 PTP · "+(k==="cooking"?"Learn one Tier 3 talent.":"Complete one branch.")+"</p><p>"+esc(d.capstoneDescription??"")+"</p><p>Reference item. Learn this talent in the Professions window.</p>"}},flags:{[ID]:{professionTalentReference:{profession:k,talent:"capstone"}}}},"talent:"+k+":capstone"));}
 for(const k of KIT_TYPES)rows[5].push(packKey(kitData(k),"artisan:"+k));for(const fly of artificialFlyItems())rows[5].push(packKey(fly,"artificial-fly:"+fly.flags[ID].artificialFly));for(const bait of tinkerBaitItems())rows[5].push(packKey(bait,"tinker-bait:"+bait.flags[ID].tinkerBait));for(const [id,r] of Object.entries(RUNES)){const data=r.category==="consumable"?copy(c.recipes["create-rune-"+id].output):materialData(runeMaterialId(id));data.img=runeIcon(r.category);rows[6+["weapon","armor","accessory","consumable"].indexOf(r.category)].push(packKey(data,"rune:"+id));if(r.ancient)rows[10].push(packKey(copy(data),"ancient:"+id));}
 for(let i=0;i<PROF_PACKS.length;i++){try{await syncProfessionPack(...PROF_PACKS[i],rows[i],missing,true);}catch(e){missing.push(PROF_PACKS[i][1]+": "+e.message);console.error(ID,"Profession pack write failed",PROF_PACKS[i][0],e);}}if(missing.length){console.warn(ID,"Profession compendium build report",missing);ui.notifications.warn("Profession compendiums: "+missing.length+" entries or packs need attention. Open the build report for details.");}else ui.notifications.info("Profession compendiums built: "+rows.map(x=>x.length).join(" / ")+".");return {counts:rows.map(x=>x.length),missing};
 }finally{buildingProfPacks=false;}}

export async function exportCreatureMaterials(){gm();if(buildingProfPacks)throw Error("Profession compendiums are already being built.");const targets=[...game.user.targets];if(targets.length!==1||targets[0].actor?.type!=="npc")throw Error("Target one NPC to export its material list.");const rows=creatureMaterials(targets[0]);if(!rows.length)throw Error("No material profile for this creature.");buildingProfPacks=true;try{const missing=[];await syncProfessionPack(...PROF_PACKS[0],rows.map(({id,material})=>packKey(materialData(id,material),"material:"+id)),missing);if(missing.length){await showProfessionPackReport({missing});ui.notifications.warn("Material export has entries that need attention. See build report.");return Math.max(0,rows.length-missing.length);}ui.notifications.info("Exported "+rows.length+" material types for "+targets[0].actor.name+".");return rows.length;}finally{buildingProfPacks=false;}}

const STATION_FLAG="craftingStation",SAFE_FLAG="craftingSafe",KIT_FLAG="artisanKit";
function sceneContext(a){
 const scene=canvas.scene,sceneId=scene?.id,grid=Number(scene?.grid?.size??canvas.grid?.size),unit=Number(scene?.grid?.distance);
 const rect=o=>{const d=o.document??o,b=o.bounds??o,x=Number(b.x??d.x),y=Number(b.y??d.y),width=Number(b.width??o.w??d.width),height=Number(b.height??o.h??d.height);return [x,y,width,height].every(Number.isFinite)&&width>0&&height>0?{x,y,width,height}:null;};
 const tokens=(canvas.tokens?.placeables??[]).filter(t=>t.actor?.uuid===a.uuid&&(!t.document.hidden||game.user.isGM)),positions=tokens.map(rect).filter(Boolean);
 const scale=grid>0&&unit>0?unit/grid:NaN,stations=[];
 let safe=!!scene?.getFlag(ID,SAFE_FLAG)&&positions.length>0;
 const combat=!!game.combat?.started&&(!game.combat.scene||game.combat.scene.id===sceneId);
 if(canvas.ready&&sceneId&&Number.isFinite(scale)&&positions.length){
  for(const o of [...(canvas.tiles?.placeables??[]),...(canvas.tokens?.placeables??[])]){
   const doc=o.document,b=rect(o);if(!b||doc.hidden&&!game.user.isGM)continue;
   if(doc.getFlag(ID,SAFE_FLAG)&&positions.some(t=>t.x+t.width/2>=b.x&&t.x+t.width/2<=b.x+b.width&&t.y+t.height/2>=b.y&&t.y+t.height/2<=b.y+b.height))safe=true;
   const raw=doc.getFlag(ID,STATION_FLAG),flag=raw?.type==="jewelcrafting"?{...raw,type:"enchanting"}:raw;if(!flag||!STATION_TYPES[flag.type])continue;
   const range=Number(flag.range??5);if(!Number.isFinite(range)||range<0)continue;
   if(positions.some(t=>distanceBetween(t,b,scale)<=range+1e-6))stations.push({id:doc.uuid,scene:sceneId,type:flag.type,name:flag.name||STATION_TYPES[flag.type]});
  }
 }
 const equipped=a.items.filter(i=>i.getFlag(ID,KIT_FLAG)&&i.system.equipped&&Number(i.system.quantity??1)>0&&(i.getFlag(ID,KIT_FLAG)!==UNIVERSAL_KIT||game.user.isGM));
 const kit=equipped.find(i=>i.getFlag(ID,"gearSlot")==="artisan")??(equipped.length===1?equipped[0]:null);
 return {sceneId,stations,gm:game.user.isGM,safe:!!canvas.ready&&!!sceneId&&safe,combat,kit:kit?.getFlag(ID,KIT_FLAG)==="jewelcrafting"?"enchanting":kit?.getFlag(ID,KIT_FLAG),kitId:kit?.id};
}
function selectedStationDoc(){gm();const selected=[...(canvas.tiles?.controlled??[]),...(canvas.tokens?.controlled??[])];if(selected.length!==1)throw Error("Select exactly one tile or NPC token on the map.");const doc=selected[0].document;if(doc.documentName==="Token"&&doc.actor?.type==="character")throw Error("Select a tile or NPC token, not a player character.");return doc;}
export async function configureCraftingStation(){
 const doc=selectedStationDoc(),old=doc.getFlag(ID,STATION_FLAG);
 const options=[["","Remove station"],...Object.entries(STATION_TYPES)].map(([k,n])=>'<option value="'+esc(k)+'" '+(k===(old?.type??"blacksmithing")?"selected":"")+'>'+esc(n)+'</option>').join("");
 const v=await prompt("Crafting Station",'<label>Station type</label><select name="type">'+options+'</select><label>Display name (optional)</label><input name="name" value="'+esc(old?.name??"")+'"><label>Interaction distance (scene units)</label><input name="range" type="number" min="0" max="30" step="0.5" value="'+esc(old?.range??5)+'">',["type","name","range"],"Save");if(!v)return;if(!v.type){await doc.unsetFlag(ID,STATION_FLAG);return;}
 const range=Number(v.range);if(!STATION_TYPES[v.type]||!Number.isFinite(range)||range<0||range>30)throw Error("Invalid station or distance.");
 await doc.setFlag(ID,STATION_FLAG,{type:v.type,name:v.name.trim()||STATION_TYPES[v.type],range});ui.notifications.info("Crafting station configured.");
}
export async function configureSafeArea(){gm();if(!canvas.scene)throw Error("Open a scene first.");const v=await prompt("Safe Crafting Area",'<p>Mark an entire scene or a selected map tile as safe for crafting. Active combat still prevents crafting.</p>'+select("scope",[["scene","Entire current scene"],["tile","Selected tile"]])+select("safe",[["yes","Mark safe"],["no","Remove safe status"]]),["scope","safe"],"Apply");if(!v)return;let doc=canvas.scene;if(v.scope==="tile"){doc=selectedStationDoc();if(doc.documentName!=="Tile")throw Error("Select a tile for a safe area.");}if(v.safe==="yes")await doc.setFlag(ID,SAFE_FLAG,true);else await doc.unsetFlag(ID,SAFE_FLAG);ui.notifications.info("Safe-area status updated.");}
function projectStation(a,p){const ctx=sceneContext(a);if(ctx.combat)return null;if(RETIRED.has(p.profession))return game.user.isGM?{name:"Legacy project"}:null;return p.station?ctx.stations.find(s=>sameStation(s,p.station))??null:matchingStation(catalog().recipes[p.recipe]??{profession:p.profession},ctx.stations);}
export function universalKitData(){return {name:"Universal Artisan Kit",type:"equipment",img:kitIcon("universal"),system:{type:{value:"trinket"},equipped:false,quantity:1,rarity:"artifact",rarities:["artifact"],source:{rules:"2014"},description:{value:"<p>GM only. Equips in the Artisan’s Kit slot and functions as every portable crafting station in a safe area outside combat.</p>"}},flags:{[ID]:{artisanKit:UNIVERSAL_KIT,gmOnly:true}}};}
export async function grantUniversalKit(a){
 gm();ensure(a);if(a.getFlag(ID,"draft"))throw Error("Select a completed character.");
 const existing=a.items.find(i=>i.getFlag(ID,KIT_FLAG)===UNIVERSAL_KIT);if(existing)return existing;
 const [item]=await a.createEmbeddedDocuments("Item",[validateProfessionItem(universalKitData())]);if(!item)throw Error("Universal Artisan Kit could not be created.");return item;
}
function kitData(k){return {name:"Artisan's Kit — "+STATION_TYPES[k],type:"equipment",img:kitIcon(k),system:{type:{value:"trinket"},equipped:false,quantity:1,rarity:"rare",source:{rules:"2014"},description:{value:"<p>A compact portable "+esc(STATION_TYPES[k])+". Equip in the Artisan's Kit slot. Craft directly in a GM-designated safe area outside combat. No rest is required. Does not grant recipes or profession training.</p>"}},flags:{[ID]:{[KIT_FLAG]:k}}};}
function rareParts(tx,use,r){return [...use].map(([i,n])=>({item:tx.items.find(x=>x._id===i),n})).filter(({item})=>tierIndex(materialDefinition(item)?.rarity)>=3&&(r.constructionRank??r.rank)<8);}
function runeChoices(a,r){const items=accessibleRecipeItems(a.items,inventoryView(a).where,PACKED_KEY,bagsOpen(a)).map(i=>i.toObject());return [["","No rune"],...Object.entries(RUNES).filter(([id])=>runeEligible(r,id)&&runeInventoryCount(items,id)>0).map(([id,v])=>[id,v.name+" ("+runeInventoryCount(items,id)+" owned)"])];}
function reserveRune(tx,r,id,q,use){if(!id)return;if(!runeEligible(r,id))throw Error("This rune is not compatible with this recipe.");let need=q,refined=0,grade=6,propertyKey=null,selected=null;const candidates=tx.items.filter(i=>i.flags?.[ID]?.material===runeMaterialId(id)||i.flags?.[ID]?.materialDefinition?.baseId===runeMaterialId(id)).sort((a,b)=>Number(!!a.flags?.[ID]?.materialDefinition?.masterwork)-Number(!!b.flags?.[ID]?.materialDefinition?.masterwork));for(const item of candidates){const n=Math.min(need,Number(item.system.quantity??0)-(use.get(item._id)??0));if(n>0){use.set(item._id,(use.get(item._id)??0)+n);need-=n;const m=materialDefinition(item),key=runePropertyKey(m);if(propertyKey!==null&&propertyKey!==key)throw Error("Use matching rune properties for each item in a batch.");propertyKey=key;selected=m;if(m?.masterwork){refined+=n;grade=Math.min(grade,tierIndex(m.rarity));}}if(!need)break;}if(need)throw Error("One compatible rune is required for each crafted item.");if(refined===q)use.refinedRuneTier=Math.max(use.refinedRuneTier??0,grade);use.runeMaterials??={};use.runeMaterials[id]=selected;}
function rareNonRuneParts(tx,use,r){return rareParts(tx,use,r).filter(({item})=>!materialDefinition(item)?.rune);}
const idsOf=v=>Array.isArray(v)?v.filter(Boolean):v?[v]:[];
function reserveRunes(tx,r,ids,q,use){const list=validateRuneSet(r,idsOf(ids),use.capacity);for(const id of list)reserveRune(tx,r,id,q,use);}
function applyRunes(data,r,ids,use){const list=validateRuneSet(r,idsOf(ids),use.capacity);if(!outputCategory(r))return;data.flags??={};data.flags[ID]??={};data.flags[ID].runeCapacity=use.capacity;data.flags[ID].craftMaterialQuality=use.quality;if(r.qualitySetsRarity){const quality=rarity[use.quality]??"common";if(tierRank(quality)>tierRank(nativeItemRarity(data.system)))setNativeRarity(data.system,quality);}for(const id of [...list].sort((a,b)=>Number(RUNES[b].kind==="enhance")-Number(RUNES[a].kind==="enhance"))){imbueCraftedOutput(data,r,id);applyInherentMagic(data,"enchanting",[use.runeMaterials?.[id]],{scope:RUNES[id].name,description:RUNES[id].description});}}
const chosenRunes=v=>[v.rune1,v.rune2,v.rune3,v.rune4].filter(Boolean);
async function craftingPrompt(a,id,bulk=false,service=null){
 const r=catalog().recipes[id],choices=runeChoices(a,r).filter(([key])=>!service||!key||!RUNES[key]?.ancient&&tierIndex(RUNES[key]?.tier)<=service.maxGrade),fields=["qty","quality","rune1","rune2","rune3","rune4"],gear=!!outputCategory(r),state=service?{learned:{}}:professionState(a),record=state.learned.cooking,extra=[];let optional="";if(r.profession==="cooking"){if(cookingRank(record,"2-0")&&(!bulk||cookingRank(record,"capstone"))&&supportingKeys(r).length){extra.push("supporting");optional+='<label>Finishing Touch · +'+3*cookingRank(record,"2-0")+'% quality</label>'+select("supporting",[["","No extra ingredient"],...supportingKeys(r).map(k=>[k,ingredientLabel(k,catalog().materials)+" ×1 extra"])]);}if(r.meal&&cookingRank(record,"0-2")){extra.push("fortify");optional+='<label>Fortifying Meals</label>'+select("fortify",[["","Normal meal"],["yes",ingredientLabel(primaryKey(r),catalog().materials)+" ×1 extra · Double effects"]]);}}
 const quality=[["","Lowest available"],...MATERIAL_TIERS.filter((t,i)=>!service||i<=service.maxGrade).map(t=>[t,t[0].toUpperCase()+t.slice(1)+" or better"])];
 const rows='<label>Structural material quality</label>'+select("quality",quality)+'<p>Common/Uncommon: 1 · Rare/Epic: 2 · Legendary: 3 · Mythic: 4. Capacity is based on actual structural ingredients.</p>'+[1,2,3,4].map(n=>'<label>Rune '+n+'</label>'+select("rune"+n,choices)).join("");
 const marker=foundry.utils.randomID(),mats=catalog().materials,formFields=[...(gear?fields:["qty"]),...extra,"customName"];
 const content=(service?'<p><strong>'+esc(service.kind==="mentor"?"Supervised crafting":"Artisan commission")+'</strong> · '+service.cost+' gp · one recipe run. '+(service.kind==="mentor"?"Earn profession experience without learning the recipe.":"No profession experience.")+'</p>':'')+'<p>'+esc(recipeOutputType(r))+' · Minimum material level: '+recipeMinimum(r)+' (basic supplies exempt).</p>'+(bulk?'<label>Recipe runs</label><input type="number" name="qty" value="2" min="2" max="20">':'<input type="hidden" name="qty" value="1">')+'<label>Custom item name (optional)</label><input type="text" name="customName" maxlength="80" placeholder="'+esc(r.name)+'"><small>Leave blank to keep the generated name.'+(bulk?" The same custom name is used for this batch; rarity and bonuses remain separate.":"")+'</small>'+(gear?rows:"")+optional+'<section class="ts-ingredient-picker" data-ingredient-picker="'+marker+'"></section>';
 const setup=app=>{const host=app?.element?.querySelector?.('[data-ingredient-picker="'+marker+'"]');if(!host||host.dataset.installed)return;host.dataset.installed="1";installIngredientSlotPicker(host,{actor:a,
  slots:values=>ingredientSlots(ingredientCosts(state,r,cookingOptions(state,r,{supporting:values.supporting,fortify:values.fortify==="yes"},bulk)),r.ingredients),
  candidates:(slot,values)=>accessibleRecipeItems(a.items,inventoryView(a).where,PACKED_KEY,bagsOpen(a)).map(item=>{const data=item.toObject(),material=materialDefinition(data,mats),materialId=data.flags?.[ID]?.material;if(!material||service&&tierIndex(material.rarity)>service.maxGrade||!eligibleIngredient(r,slot.key,data,material,values.quality)||Number(data.system.quantity??0)<1)return null;return {id:item.id,uuid:item.uuid,name:item.name,img:item.img,rarity:material.rarity,quantity:Number(data.system.quantity),detail:materialPropertySummary(materialInfo(materialId,material,state,[],{revealAll:game.user.isGM}))};}).filter(Boolean),
  label:slot=>ingredientLabel(slot.key,mats),notify:message=>ui.notifications.warn(message)
 });};
 const hooks=[["renderDialogV2",Hooks.on("renderDialogV2",setup)],["renderApplicationV2",Hooks.on("renderApplicationV2",setup)]];
 try{return await foundry.applications.api.DialogV2.wait({window:{title:(service?(service.kind==="mentor"?"Mentored · ":"Commission · "):bulk?"Bulk Craft ":"Craft ")+r.name},position:{width:560},modal:false,content,buttons:[{action:"ok",label:service?.kind==="commission"?"Place Commission":"Start Crafting",callback:(event,button)=>{const form=button.form,values=Object.fromEntries(formFields.map(k=>[k,form.elements[k].value]));const picker=form.querySelector('[data-ingredient-picker="'+marker+'"]');values.slots=picker?.ingredientSelections?.()??{};return values;}}],close:()=>null});}
 finally{for(const [event,hook] of hooks)Hooks.off(event,hook);}


}
const shatterLocks=new Set();
export async function shatterRune(item){
 const a=item?.actor,id=item?.getFlag(ID,"consumable")?.rune,r=RUNES[id];ensure(a);if(r?.category!=="consumable")throw Error("Only consumable runes can be shattered.");if(shatterLocks.has(a.uuid))throw Error("A rune is already being used.");
 shatterLocks.add(a.uuid);
 try{if(a.effects.some(e=>activeShatterEffect(e,id,now())))throw Error("This rune buff is already active.");if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Shatter "+r.name},content:"<p>"+esc(r.description)+"</p>"}))return;
 const source=a.items.get(item.id);if(!source||Number(source.system.quantity??0)<1)throw Error("Rune no longer available.");
 const effectData=shatterEffectData(id,{img:item.img,worldTime:now(),multiplier:(Number(item.getFlag(ID,"masterworkDuration"))||1)*(Number(item.getFlag(ID,"inherentRuneDuration"))||1)});
 const [effect]=await a.createEmbeddedDocuments("ActiveEffect",[effectData]);if(!effect)throw Error("Rune buff could not be applied.");
 const saved=effect.toObject();if(!effectData.system.changes.every(c=>saved.system?.changes?.some(x=>x.key===c.key&&x.type===c.type&&String(x.value)===c.value))||Number(saved.duration?.value)!==effectData.duration.value||saved.duration?.units!=="seconds"){await effect.delete();throw Error("Rune effect data was not accepted by Foundry; the rune was not consumed.");}
 try{await atomic(a,tx=>{const source=tx.items.find(i=>i._id===item.id);if(!source)throw Error("Rune no longer available.");tx.take(source,1);});}catch(e){await effect.delete();throw e;}
 try{playShatterRuneFX(a,effect,id);}catch(e){console.debug(ID,"Rune visual feedback unavailable",e);}
 await announcement(a,"Rune Shattered",r.description);
 }finally{shatterLocks.delete(a.uuid);}
}

async function attemptCraftChallenge(r,out,use,s,onSession,a,id){if(r.profession==="cooking"&&["meal","mushroom-broth"].includes(id))return runMealInteraction(r,id,use.records.map(row=>({...row,img:a.items.get(row.id)?.img??materialIcon("",row.material)})),onSession);return runCraftChallenge(r,challengeDifficulty(r,nativeItemRarity(out.data.system),Math.max(tierIndex(use.quality),use.refinedRuneTier??0)),!!r.restorative&&has(s,r.profession,"0-2"),onSession);}
function showCraftResult(score){if(score?.bulk)return score.upgradedCount===undefined?"Bulk crafting":score.upgradedCount+" upgraded · "+score.duplicates+" bonus items";return score?.total?score.success+"/"+score.total+" checks · "+score.chance+"% upgrade chance"+(score.upgraded?" · Masterwork!":""):"No challenge bonus";}
function addMasterworkPerk(data){
 const flags=data.flags[ID];if(flags.masterworkPerk)return;flags.masterworkPerk=true;
 const sys=data.system??={},category=outputCategory({output:data});let detail="";
 if(category==="weapon"){
  if(sys.damage?.base){const d=sys.damage.base;d.bonus=[d.bonus,"1"].filter(x=>x&&x!=="0").join(" + ");if(sys.damage.versatile?.denomination){const v=sys.damage.versatile;v.bonus=[v.bonus,"1"].filter(x=>x&&x!=="0").join(" + ");}detail="+1 weapon damage.";}
  else detail="Deal 1 additional damage on a weapon hit (manual).";
 }else if(category==="armor"){
  sys.armor??={};const old=Number(sys.armor.magicalBonus??0);if(Number.isFinite(old))sys.armor.magicalBonus=String(old+1);detail="+1 AC, in addition to existing bonuses.";
 }else if(category==="accessory"){
  sys.properties=[...new Set([...(sys.properties??[]),"mgc"])];sys.attunement="required";data.effects??=[];data.effects.push({name:"Masterwork",img:"icons/svg/aura.svg",transfer:true,disabled:false,changes:[{key:"system.rolls.ability.save.bonus",mode:2,value:"1",priority:20}]});detail="+1 to saving throws while equipped and attuned.";
 }else if(data.type==="consumable"){
  if(flags.consumable?.kind==="rune"){flags.masterworkDuration=1.5;detail="Shatter buff lasts 50% longer.";}
  else if(flags.craftProfession==="cooking")detail="Increase the temporary hit points granted by this food by 2 (apply manually).";
  else detail="After using this consumable, its recipient gains 3 temporary hit points (apply manually; does not stack with other temporary hit points).";
 }else detail="Exceptional craftsmanship and quality.";
 sys.description??={};sys.description.value=(sys.description.value??"")+"<hr><p><strong>Masterwork:</strong> "+detail+"</p>";
}
function improveCraftedOutput(out,r,score,use,rng=Math.random,state={},bulkResult=null){
 const refinedDefinition=refinedMaterial(r,catalog().materials[r.output?.material],use.records??[])??enchantedStock(r,catalog().materials[r.output?.material],use.inputs);
 if(refinedDefinition)out.data=materialData(refinedDefinition.id,refinedDefinition.definition);
 const data=out.data;data.flags??={};data.flags[ID]??={};const f=data.flags[ID],sys=data.system??={};
 if(r.fishingGear||r.fixedMaterialTier){out.qty+=extraStock(state.learned?.[r.profession],r,use.records??[],rng);return {chance:0,upgraded:false,to:nativeItemRarity(sys)};}
 applyInherentGear(data,outputCategory(r),use.inputs);
 applyInherentMagic(data,r.profession,use.inputs,{restorative:r.restorative===true,runeSeconds:RUNES[data.flags?.[ID]?.consumable?.rune]?.seconds??0});
 const refined=use.refinedRuneTier??0;if(refined>0&&outputCategory(r)){setNativeRarity(sys,NATIVE_TIERS[Math.max(rarityIndex(nativeItemRarity(sys)),refined)]);f.refinedRuneMasterwork=true;addMasterworkPerk(data);}
 const bonus=cookingQuality(state,r,score,use.inputs,use.quantity??1,use.options)+backgroundQuality(state,r.profession)+advancedCraftQuality(state,r);let result=bulkResult??qualityRoll(score,nativeItemRarity(sys),rng,bonus);if(!bulkResult&&guaranteedCooking(state,r,use.records??[],rankOf(state.learned?.cooking?.xp??0,"cooking"))){const tier=rarityIndex(nativeItemRarity(sys));result={...result,chance:100,upgraded:tier<5,guaranteed:true,to:NATIVE_TIERS[Math.min(5,tier+1)]};}const meal=cookingMeal(state,r,use.inputs,result.upgraded,use.options,result.to??nativeItemRarity(sys));if(meal){f.meal=meal;sys.description??={};sys.description.value="<p>"+mealDescription(meal)+"</p>";}if(!result.upgraded)return result;
 setNativeRarity(sys,result.to);f.craftProfession=r.profession;
 if(f.material){
  const old=f.material,m=f.materialDefinition??catalog().materials[old],tier=MATERIAL_TIERS[rarityIndex(result.to)];
  if(m){const definition={...copy(m),baseId:m.baseId??old,name:"Masterwork "+m.name,rarity:tier,masterwork:true};const row=materialData("masterwork~"+old+"~"+tier,definition);setNativeRarity(row.system,result.to);out.data=row;row.flags[ID].masterwork=true;}
 }else{data.name="Masterwork "+data.name;f.masterwork=true;if(!meal)addMasterworkPerk(data);else f.masterworkPerk=true;}
 return result;
}
function runeInventoryCount(items,id){return items.filter(i=>i.flags?.[ID]?.material===runeMaterialId(id)||i.flags?.[ID]?.materialDefinition?.baseId===runeMaterialId(id)).reduce((n,i)=>n+Number(i.system.quantity??0),0);}

const professionIcons={blacksmithing:"hammer",alchemy:"flask",enchanting:"gem",leatherworking:"shirt",tailoring:"scissors",harvesting:"knife",mining:"pickaxe",fishing:"fish",archaeology:"landmark"};
const cookingArt={"foundation":"camp-cook","0-0":"hearty-meals","0-1":"resourceful-cook","0-2":"fortifying-meals","1-0":"monster-chef","1-1":"exotic-palate","1-2":"master-chef","2-0":"finishing-touch","2-1":"appetizing-presentation","2-2":"bulk-preparation","capstone":"culinary-legend"};
function talentCard({key,name,n,max,ready,description,requirements="",art="",icon="star",foundation=false}){
 const learned=n>=max,meta=foundation?"Rank 1 · Learned":n+"/"+max,tip=description+(requirements?"\n\n"+requirements:"");
 return '<div class="ts-prof-node ts-prof-icon-node '+(learned?"owned":ready?"ready":"locked")+'" tabindex="0" data-talent-name="'+esc(name)+'" data-talent-meta="'+esc(meta)+'" data-talent-tip="'+esc(tip)+'"><button type="button" '+(foundation?'disabled':'data-action="talent:'+esc(key)+'" '+(!ready?'disabled':''))+' aria-label="'+esc(name+" "+meta)+'"><span class="ts-prof-talent-art">'+(art?'<img src="modules/the-system/assets/professions/'+esc(art)+'.svg" alt="">':glyph(icon))+'<span class="ts-prof-rank-badge">'+esc(foundation?"✓":meta)+'</span></span><b>'+esc(name)+'</b></button></div>';
}
function renderFishingTree(p,d){
 const all=[...FISHING_BRANCHES.flatMap(b=>b.nodes),...FISHING_GENERAL,FISHING_CAPSTONE];
 const card=n=>talentCard({key:n.id,name:n.name,n:fishingTalentRank(p.talents,n.id),max:n.max,ready:talentReady(p,d,n.id),description:n.description,requirements:"Requires Fishing rank "+fishingTalentRequirement(n,fishingTalentRank(p.talents,n.id))+(n.requires.length?" and "+n.requires.map(k=>all.find(x=>x.id===k).name).join(" or "):"")+". Costs 1 PTP.",icon:n.icon});
 const branches=FISHING_BRANCHES.map(b=>'<section class="ts-fishing-branch"><h4>'+esc(b.name)+'</h4><div class="ts-fishing-root">'+card(b.nodes[0])+'</div><div class="ts-fishing-fork"><div>'+card(b.nodes[1])+card(b.nodes[3])+'</div><div>'+card(b.nodes[2])+card(b.nodes[4])+'</div></div><div class="ts-fishing-mastery">'+card(b.nodes[5])+'</div></section>').join("");
 return '<div class="ts-prof-tree ts-prof-icon-tree ts-fishing-tree"><div class="ts-fishing-foundation">'+talentCard({name:"Search Area",n:1,max:1,ready:false,description:"Nature checks search your current expedition room. Outside expeditions, fishing search range starts at 30 ft; range upgrades apply there.",icon:"fish",foundation:true})+'</div><div class="ts-fishing-branches">'+branches+'</div><div class="ts-fishing-foundation">'+FISHING_GENERAL.map(card).join("")+'</div><div class="ts-fishing-capstone">'+card(FISHING_CAPSTONE)+'</div></div>';
}
function renderTalentTree(p,d){if(["Harvesting","Mining"].includes(d.name))return renderHarvestTree(p,d);if(d.name==="Cooking")return renderCookingTree(p,d);if(d.name==="Fishing")return renderFishingTree(p,d);
 const icon=professionIcons[Object.keys(PROFESSIONS).find(k=>PROFESSIONS[k].name===d.name)]??d.icon;
 const branches=d.branches.map((b,i)=>'<section><h4>'+esc(b.name)+'</h4>'+b.nodes.map((node,j)=>{const k=talentId(i,j);return talentCard({key:k,name:node.name,n:Number(p.talents[k])||0,max:node.max??1,ready:talentReady(p,d,k),description:node.description,requirements:"Requires profession rank "+(node.rank+(Number(p.talents[k])||0)*(node.rankStep??0))+(j?" and "+b.nodes[j-1].name:"")+".",icon});}).join("")+'</section>').join("");
 return '<div class="ts-prof-tree ts-prof-tree-connected ts-prof-icon-tree"><div class="ts-prof-foundation">'+talentCard({name:d.name,n:1,max:1,ready:false,description:"Basic profession training.",icon,foundation:true})+'</div><div class="ts-prof-branches" style="--branch-count:'+d.branches.length+'">'+branches+'</div><div class="ts-prof-capstone">'+talentCard({key:"capstone",name:d.capstone,n:p.talents.capstone?1:0,max:1,ready:talentReady(p,d,"capstone"),description:d.capstoneDescription??"Profession capstone.",requirements:"Requires rank 50 and 5 points in one Mastery.",icon:"crown"})+'</div></div>';
}
function validateCraftQuantity(state,r,q,bulk){
 if(!bulk){if(q!==1)throw Error("Craft one recipe at a time or unlock Bulk Crafting.");return null;}
 const p=state.learned[r.profession],rules=bulkRules(p,r,rankOf(p?.xp??0,r.profession));if(!rules||q<2)throw Error("Bulk crafting requires its talent and a recipe at least two ranks below your current rank.");return rules;
}
function bulkOutputs(template,r,use,state,rules,q,id,rng=Math.random){
 const outputs=[];let upgradedCount=0,duplicates=0,highest=null,minChance=100,maxChance=0;const masterRuns=new Set();
 const runs=Array.from({length:q},(_,run)=>({run,count:r.profession==="mining"?smeltingQuantity(state.learned.mining?.talents,template.qty,rng):template.qty}));
 for(const {run,count:units} of runs)for(let i=0;i<units;i++){
  const out={data:copy(template.data),qty:1};const records=(use.records??[]).filter(x=>x.run===run),inputs=records.map(x=>x.material);const chance=rules.quality+backgroundQuality(state,r.profession)+cookingQuality(state,r,null,inputs,1,use.options,true),result=bulkRoll({...rules,quality:chance},nativeItemRarity(out.data.system),rng);
  improveCraftedOutput(out,r,null,{...use,inputs,records},rng,state,result);
  out.data.flags??={};out.data.flags[ID]??={};out.data.flags[ID].craftedRecipe=id;
  minChance=Math.min(minChance,result.chance);maxChance=Math.max(maxChance,result.chance);const count=result.duplicate?2:1;duplicates+=count-1;if(result.upgraded){upgradedCount+=count;highest=result;masterRuns.add(run);}
  const stackKey=professionStackKey(out.data,catalog().recipes);const existing=outputs.find(x=>r.profession==="cooking"?!!stackKey&&professionStackKey(x.output,catalog().recipes)===stackKey:x.output.name===out.data.name&&nativeItemRarity(x.output.system)===nativeItemRarity(out.data.system)&&(x.output.flags?.[ID]?.material??null)===(out.data.flags?.[ID]?.material??null)&&JSON.stringify(x.output.flags?.[ID]?.inheritedProperties??[])===JSON.stringify(out.data.flags?.[ID]?.inheritedProperties??[])&&JSON.stringify(x.output.flags?.[ID]?.inheritedMagic??[])===JSON.stringify(out.data.flags?.[ID]?.inheritedMagic??[]));if(existing)existing.quantity+=count;else outputs.push({output:out.data,quantity:count});
 }
 const featured=outputs.find(x=>nativeItemRarity(x.output.system)===highest?.to)??outputs[0];
 return {name:r.name,masterworkRuns:masterRuns.size,output:featured.output,outputQty:outputs.reduce((n,x)=>n+x.quantity,0),outputs,challenge:{bulk:true,chance:maxChance,minChance,upgraded:!!highest,upgradedCount,duplicates,from:highest?.from,to:highest?.to}};
}

const craftOptions=v=>({supporting:v.supporting??"",fortify:v.fortify==="yes",slots:v.slots??{},customName:normalizeCraftName(v.customName)});
function consumeCraftMaterials(tx,r,use,q){const saved=r.profession==="mining"?smeltingRefunds(tx.s.learned.mining?.talents,use.records??[]):r.profession==="cooking"?cookingRefunds(tx.s,r,use.records??[],q):specialtyRefunds(tx.s.learned[r.profession],r,use.records??[]);const rate=backgroundId(tx.s)==="orphan"?.05:backgroundId(tx.s)==="tower-guard"&&r.profession==="blacksmithing"?.1:0;if(rate)for(let run=0;run<q;run++){if(r.specialty!=null&&use.records.length<=1+[...saved.values()].reduce((a,b)=>a+b,0))continue;const support=(use.records??[]).find(x=>x.run===run&&supportingKeys(r).includes(x.key)&&(use.get(x.id)??0)>(saved.get(x.id)??0));if(support&&Math.random()<rate)saved.set(support.id,(saved.get(support.id)??0)+1);}for(const [id,n] of use){const item=tx.items.find(x=>x._id===id),material=materialDefinition(item),materialId=item?.flags?.[ID]?.material;if(n>0&&material&&materialId)learnMaterialProperties(tx.s,materialId,material);const count=n-(saved.get(id)??0);if(count>0)tx.take(item,count);}return saved;}
function renderHarvestTree(p,d){
 const mining=d.name==="Mining",branches=mining?MINING_BRANCHES:HARVEST_BRANCHES,neutrals=mining?MINING_NEUTRALS:HARVEST_NEUTRALS,capstone=mining?MINING_CAPSTONE:HARVEST_CAPSTONE,rankTalent=mining?miningRank:harvestRank,description=mining?miningTalentDescription:harvestTalentDescription,spent=mining?miningForkSpent:forkSpent;
 const card=(key,node,requirements)=>talentCard({key,name:node.name,n:rankTalent(p.talents,key),max:node.max,ready:talentReady(p,d,key),description:description(p,key),requirements,icon:node.icon});
 const row=(className,render)=>'<div class="ts-harvest-tier '+className+'">'+branches.map((b,i)=>'<div class="ts-harvest-slot">'+render(b,i)+'</div>').join("")+'</div>';
 const heads=row("ts-harvest-heads",b=>'<h4>'+esc(b.name)+'</h4>');
 const first=row("ts-harvest-first",(b,i)=>card(i+"-0",b.nodes[0],"Requires "+d.name+" rank 2."));
 const forks=row("ts-harvest-forks",(b,i)=>'<div class="ts-harvest-fork">'+card(i+"-1",b.nodes[1],"Requires rank "+(b.nodes[1].rank+rankTalent(p.talents,i+"-1")*5)+" and "+b.nodes[0].name+".")+card(i+"-2",b.nodes[2],"Requires rank "+(b.nodes[2].rank+rankTalent(p.talents,i+"-2")*5)+" and "+b.nodes[0].name+".")+'</div><small class="ts-harvest-fork-spent">'+Math.min(5,spent(p,i))+'/5 fork points</small>');
 const masters=row("ts-harvest-masters",(b,i)=>card(i+"-3",b.nodes[3],"Requires rank 35 and 5 total points in either fork talent."));
 const general=Object.entries(neutrals).sort(([,a],[,b])=>a.rank-b.rank).map(([key,n])=>'<div class="ts-harvest-general-slot"><small>Rank '+n.rank+'</small>'+card(key,n,"Requires "+d.name+" rank "+(n.rank+rankTalent(p.talents,key)*(["woodcraft","search"].includes(key)?10:5))+". No specialization prerequisite.")+'</div>').join("");
 const prime=talentCard({name:"Search Area",n:1,max:1,ready:false,description:"Nature checks search your current expedition room. Outside expeditions, resource search range starts at 30 ft; range upgrades apply there.",icon:mining?"pickaxe":"knife",foundation:true});
 return '<div class="ts-prof-tree ts-prof-icon-tree ts-harvest-tree ts-harvest-clean"><div class="ts-harvest-layout"><div class="ts-harvest-main"><div class="ts-harvest-foundation-wrap">'+prime+'</div><div class="ts-harvest-rail ts-harvest-rail-top"></div>'+heads+first+forks+masters+'<div class="ts-harvest-rail ts-harvest-rail-bottom"></div><div class="ts-harvest-capstone-wrap">'+card("capstone",capstone,"Requires rank 50 and any master specialization talent.")+'</div></div><div class="ts-harvest-side"><h4>General</h4><div class="ts-harvest-general-column">'+general+'</div></div></div></div>';
}
function renderCookingTree(p,d){
 const branches=d.branches.map((b,i)=>'<section><h4>'+esc(b.name)+'</h4>'+b.nodes.map((node,j)=>{const k=talentId(i,j);return talentCard({key:k,name:node.name,n:cookingRank(p,k),max:node.max,ready:talentReady(p,d,k),description:cookingTalentDescription(p,k),requirements:j===3?"Requires Cooking rank "+(12+4*cookingRank(p,k))+" and 2 points in "+b.nodes[0].name+".":"Requires Cooking rank "+([2,15,32][j]+5*cookingRank(p,k))+". "+(j?"Requires "+b.nodes[j-1].name+" (at least 1 point) and 5 total Tier "+j+" points ("+tierSpent(p,j-1)+"/5).":"Costs 1 PTP per rank."),art:cookingArt[k]??cookingArt[i+"-0"]});}).join("")+'</section>').join("");
 return '<div class="ts-prof-tree ts-prof-tree-connected ts-prof-icon-tree ts-cooking-tree"><div class="ts-prof-foundation">'+talentCard({name:"Camp Cook",n:1,max:1,ready:false,description:"Basic Cooking training and starter recipes.",art:cookingArt.foundation,foundation:true})+'</div><div class="ts-prof-branches" style="--branch-count:3">'+branches+'</div><div class="ts-prof-capstone">'+talentCard({key:"capstone",name:d.capstone,n:cookingRank(p,"capstone"),max:1,ready:talentReady(p,d,"capstone"),description:d.capstoneDescription,requirements:"Requires rank 50 and any Tier 3 talent.",art:cookingArt.capstone})+'</div></div>';
}
function installProfessionTalentTips(root){
 let hover=null;
 const hide=()=>{root.querySelector(".ts-prof-talent-tooltip")?.remove();hover=null;};
 const show=node=>{hide();hover=node;const el=document.createElement("aside");el.className="ccs-item-tooltip ts-prof-talent-tooltip";for(const [tag,value] of [["strong",node.dataset.talentName],["small",node.dataset.talentMeta],["div",node.dataset.talentTip]]){const n=document.createElement(tag);n.textContent=value??"";if(tag==="div")n.className="ccs-tip-description";el.append(n);}root.append(el);const r=node.getBoundingClientRect(),t=el.getBoundingClientRect(),view=windowViewport(root);el.style.left=Math.max(6,Math.min(view.innerWidth-t.width-6,r.right+t.width+8>view.innerWidth?r.left-t.width-8:r.right+8))+"px";el.style.top=Math.max(6,Math.min(view.innerHeight-t.height-6,r.top))+"px";};
 root.addEventListener("pointerover",e=>{const node=e.target.closest("[data-talent-tip]");if(node&&node!==hover)show(node);});
 root.addEventListener("pointerout",e=>{if(hover&&!hover.contains(e.relatedTarget))hide();});
 root.addEventListener("focusin",e=>{const node=e.target.closest("[data-talent-tip]");if(node)show(node);});
 root.addEventListener("focusout",hide);root.addEventListener("pointerdown",hide);root.addEventListener("scroll",hide,true);
}

async function showProfessionPackReport(result){
 const lines=result.missing.map(String);
 const report="The System "+game.modules.get(ID).version+" — Profession Compendiums\n"+lines.map((line,i)=>(i+1)+". "+line).join("\n");
 return foundry.applications.api.DialogV2.wait({window:{title:"Profession Compendium Build Report"},position:{width:620},content:'<p>'+lines.length+' entries or packs need attention. Other entries were processed where possible.</p><textarea readonly style="width:100%;min-height:220px;resize:vertical;font:12px monospace" aria-label="Build report">'+esc(report)+'</textarea>',buttons:[{action:"copy",label:"Copy Report",callback:async()=>{try{await navigator.clipboard.writeText(report);ui.notifications.info("Build report copied.");}catch(e){console.warn(ID,"Could not copy report",e);ui.notifications.warn("Select the report text and copy it manually.");return false;}}},{action:"close",label:"Close"}],close:()=>null});
}

Hooks.on("updateUser",()=>{if(activeGM()?.id===game.user.id)prepareSharedResources().catch(e=>console.warn(ID,"Shared resource recovery",e));});

// Recover only minimum rarities supported by old craft metadata; never reroll quality.
async function repairCraftedWeaponRanks(){
 if(game.user.id!==activeGM()?.id)return;
 const actors=new Map([...game.actors].map(a=>[a.uuid,a]));
 for(const scene of game.scenes??[])for(const token of scene.tokens??[])if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
 const recipes=catalog().recipes;
 for(const a of actors.values()){
  const updates=[];
  for(const item of a.items??[]){
   const data=item.toObject(),recipe=recipes[data.flags?.[ID]?.craftedRecipe],patch={_id:item.id};
   const description=data.system?.description?.value,clean=immersiveItemDescription(description);
   if(clean!==description)patch["system.description.value"]=clean;
   if(recipe&&applyWeaponRank(data,recipe,{legacy:true})){
    patch["system.damage.base"]=data.system.damage.base;
    if(data.system.damage.versatile)patch["system.damage.versatile"]=data.system.damage.versatile;
    patch["flags."+ID+".weaponRankDamage"]=1;
   }
   if(Object.keys(patch).length>1)updates.push(patch);
  }
  if(updates.length)try{await a.updateEmbeddedDocuments("Item",updates);}catch(error){console.warn(ID,"Could not repair crafted items",a.uuid,error);}
 }
}

// Refresh only module-managed default artwork, never unrelated items or custom image paths.
async function refreshProfessionArtwork(){
 if(game.user.id!==activeGM()?.id)return 0;
 const {packIcon,packBeltIcon,packBagIcon}=await import("./profession-icon-pack.mjs");
 if(!packIcon("dagger-common"))return 0;
 const actors=new Map([...game.actors].map(a=>[a.uuid,a]));
 for(const scene of game.scenes??[])for(const token of scene.tokens??[])if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);
 const oldDefault=img=>/^modules\/the-system\/assets\/(?:illustrated\/(?:material-|crafted-|profession-icons\/)|bags\/|potion-belt\.svg)/.test(String(img??""))||img==="icons/svg/item-bag.svg";
 const resolve=i=>{
  const f=i.flags?.[ID]??{},recipe=catalog().recipes[f.craftedRecipe];
  if(!oldDefault(i.img))return null;
  if(f.potionBelt)return packBeltIcon(Math.max(0,Math.min(5,(Number(f.potionBelt.slots)||1)-1)));
  if(f.inventoryBag){const g=["common","uncommon","rare","veryRare","legendary","artifact"];return packBagIcon(f.inventoryBag.profession,Math.max(0,g.indexOf(f.inventoryBag.tier??nativeItemRarity(i.system))));}
  if(f.material){const m=f.materialDefinition??catalog().materials[f.material];if(!m)return null;const img=materialIcon(f.material,{...m,rarity:m.rarity??nativeItemRarity(i.system)});return img.includes("/profession-icons/")?img:null;}
  if(recipe&&!recipe.fishingGear){const img=craftedIcon(recipe,i);return img.includes("/profession-icons/")?img:null;}
  return null;
 };
 let count=0;
 for(const a of actors.values()){
  const updates=[];for(const i of a.items??[]){const img=resolve(i);if(img&&img!==i.img)updates.push({_id:i.id,img});}
  if(updates.length)try{await a.updateEmbeddedDocuments("Item",updates);count+=updates.length;}catch(e){console.warn(ID,"Profession artwork refresh",a.uuid,e);}
 }
 for(const i of game.items??[]){const img=resolve(i);if(img&&img!==i.img)try{await i.update({img});count++;}catch(e){console.warn(ID,"Profession artwork refresh",i.uuid,e);}}
 if(count)ui.notifications.info("The System: refreshed artwork for "+count+" profession items.");
 return count;
}

async function repairCraftedRarities(){
 if(game.user.id!==activeGM()?.id)return;
 const actors=new Map([...game.actors].map(a=>[a.uuid,a]));
 for(const scene of game.scenes??[])for(const token of scene.tokens??[]){if(!token.actorLink&&token.actor)actors.set(token.actor.uuid,token.actor);}
 let repaired=0;
 for(const a of actors.values()){
  const updates=[];
  for(const i of a.items??[]){const tier=recoverCraftRarity(i,catalog().recipes);if(tier&&tierRank(tier)>tierRank(nativeItemRarity(i.system)))updates.push({_id:i.id,"system.rarities":[tier],"flags.the-system.craftRarity":tier});}
  if(updates.length)try{await a.updateEmbeddedDocuments("Item",updates);repaired+=updates.length;}catch(error){console.warn(ID,"Could not recover crafted rarity",a.uuid,error);}
 }
 if(repaired)ui.notifications.info("The System: recovered rarity for "+repaired+" crafted item(s).");
}

// Keep the persisted description discovery-neutral. Replace its presentation only
// on the viewing client's native item sheet, including compendium documents.
function renderMaterialKnowledge(app,html){
 const item=app.document??app.item;
 if(item?.documentName!=="Item"||!item.getFlag(ID,"material"))return;
 const root=html?.querySelectorAll?html:app.element;
 if(!root?.querySelectorAll)return;
 const info=materialTooltip(item,item.actor??game.user.character);
 if(!info)return;
 for(const old of root.querySelectorAll(".ts-material-tip")){
  // Do not alter a live description editor or its underlying stored source.
  if(old.closest("prose-mirror,[contenteditable=true],textarea"))continue;
  const template=document.createElement("template");
  template.innerHTML=materialInfoHTML(info,{heading:false});
  old.replaceWith(template.content);
 }
}
Hooks.on("renderApplicationV2",renderMaterialKnowledge);

async function caughtBaitReward(tx,baitInfo,rewards){
 if(!baitInfo?.caughtBeast||Math.random()>=baitInfo.rewardChance)return "";
 const candidates={book:[],ascension:[]};
 for(const key of ["ts-general-books","ts-class-books","ts-standard-ascensions","ts-extended-ascensions","ts-fishing-ascensions"]){
  const pack=game.packs.get("world."+key);if(!pack)continue;
  try{for(const item of await pack.getDocuments()){
   const f=item.flags?.[ID]?.consumable;
   if(!f||!Object.hasOwn(candidates,f.kind)||item.system?.source?.rules==="2024")continue;
   const rarity=itemRarity(item),rank=["common","uncommon","rare","epic","legendary","mythic"].indexOf(rarity);
   if(rank>Math.min(3,baitInfo.check))continue;
   if(!candidates[f.kind].some(d=>d.flags[ID].consumable.key===f.key)){const data=item.toObject();for(const k of ["_id","_stats","folder","ownership","sort"])delete data[k];candidates[f.kind].push(data);}
  }}catch(e){console.warn(ID,"Fishing bonus reward pack unavailable",key,e);}
 }
 candidates.ascension=candidates.ascension.filter(d=>!tx.s.claims["fishing-crystal:"+d.flags[ID].consumable.key]);
 const kinds=Object.keys(candidates).filter(k=>candidates[k].length);if(!kinds.length)return "";
 const kind=pick(kinds);if(kind==="ascension"&&Math.random()>=.1)return "";const data=pick(candidates[kind]);if(kind==="ascension")tx.s.claims["fishing-crystal:"+data.flags[ID].consumable.key]=true;tx.add(data,1);rewards.push(rewardRow(data.flags[ID].consumable.key,{name:data.name,rarity:itemRarity(data)},1,data.img));return " · Bait bonus: "+data.name+" discovered!";
}
async function resolvePurchasedFishing(a,scene,id,requester,requestId,period,table,options){
 let encounter,catchSpot,normalData,combatData,finishCatchPause;
 let keepCombatPause=false;
 try{
 const result=await atomic(a,async tx=>{
  tx.catchProfession="fishing";const s=tx.s,p=s.learned.fishing,{spot,centers}=checkSpot(a,id,"fishing",scene,requester);
  const allowed=gatheringAccess(spot,gatheringContext(a,s,"fishing",spot,centers,scene,true));if(!p||!allowed.allowed)throw Error(allowed.reason||"Fishing is not learned.");
  const bait=options.baitId?tx.items.find(i=>i._id===options.baitId&&fishingBait(i,spot.environment,options.ability??"wis")):options.baitId===""?null:tx.items.find(i=>fishingBait(i,spot.environment,options.ability??"wis"));
  if((spot.bait!==false||options.baitId)&&!bait)throw Error("Selected fishing bait is unavailable.");
  const saved=fishingLoadout(fishingInventory(a),s.fishingEquipment),legacy=options.gearId?fishingLoadout(fishingInventory(a),{gear:options.gearId}):null;
  const selection={tackle:options.tackleId??legacy?.tackle??saved.tackle,rod:options.rodId??legacy?.rod??saved.rod};
  const equipment=resolveFishingLoadout(fishingInventory(a),selection,options.ability??"wis",spot.tackle);
  const baitInfo=fishingBait(bait,spot.environment,options.ability??"wis");
  s.fishingEquipment={...(options.ability==="str"?saved:selection),bait:bait?._id??"",style:options.ability??"wis",enchantedStyle:enchantedStyle(options.enchantedStyle??s.fishingEquipment?.enchantedStyle)};
  catchSpot={...spot};
  encounter=await resolveIOFishing(a,table,options,p.talents??{},baitInfo?.check??0,options.interactive?step=>chooseFishingStep(requester,requestId,step,options.fxId):null,s,spot,{...equipment,tableBonus:baitInfo?.table??0,day:day(),bobberItems:tx.items,consumeBobber:(item,q)=>tx.take(item,q)});
  if(spot.leviathan&&encounter.combatActorUuid&&encounter.caught){
   const normal=normalCombatCatch(encounter);normalData=caughtItem(normal);combatData=copy(normalData);
   combatData.system.price=combatCatchPrice(encounter.special,encounter.item.system?.price);
   combatData.flags[ID].fishingCatch.combat=true;
   finishCatchPause=beginCombatCatchPause();
   if(await chooseCombatCatch(a,encounter,normalData,combatData)==="fight")encounter.rewardItem=combatData;
   else encounter=normal;
  }else if(encounter.kind==="manual"&&encounter.caught&&encounter.item){
   encounter=normalCombatCatch(encounter);
  }
  if(encounter.frostUsed){const rod=tx.items.find(i=>i._id===equipment.rod.id);rod.system.uses.spent=Number(rod.system.uses.spent??0)+1;tx.touch(rod);}
  verifyReservedResource(a,scene,id,"fishing",requester,requestId,period,spot);
  s.claims[receiptKey(scene,spot)]={id:requestId,spent:true};
  const baitWear=bait&&usesFishingBait(encounter)?(backgroundId(tx.s)==="wanderer"&&Math.random()<.1?"Bait preserved":spendFishingBait(tx,bait)):"";
  const rewards=[];let message=encounter.message+(baitWear?" · "+baitWear:"");
  const learned=learnFishEncounter(s,encounter);if(learned.learnedSeen)message+=" · You got a look at the fish.";if(learned.learnedDC)message+=" · Catch DC learned for future encounters.";
  const newDiscovery=learned.newDiscovery===true;
  if(newDiscovery&&encounter.item&&encounter.kind!=="fish")discover(s,"fishing","io-"+encounter.item.id,{name:encounter.item.name});
  const unknown=encounter.kind==="escaped"&&!encounter.previouslyKnown,knowledge=encounter.item&&encounter.encounter?fishKnowledge(s,encounter.item,encounter.encounter.dc):null;
  if(encounter.kind==="junk"){
   if(p.talents.salvager)earned(s,"fishing",3*fishingTalentRank(p.talents,"salvager"));
   const plan=fishingJunkPlan(encounter.item);
   if(plan?.material){
    const definition=catalog().materials[plan.material];if(!definition)throw Error("Missing salvage material: "+plan.material);
    const quantity=fishingSalvage(p.talents,plan.quantity,definition.rarity);
    grantMaterial(tx,plan.material,quantity);
    rewards.push(rewardRow(plan.material,definition,quantity,materialIcon(plan.material,definition)));
    message+=" · Salvaged "+quantity+" × "+definition.name;
   }else{
    const data=caughtItem(encounter);tx.add(data,1);rewards.push(rewardRow(encounter.item.id,{name:data.name,rarity:itemRarity(data)},1,data.img));
    if(plan?.price)message+=" · Salvage value "+plan.price.value+" "+plan.price.denomination;
   }
  }
  if(encounter.kind==="manual"&&encounter.caught)earned(s,"fishing",fishingXP(encounter.level,rankOf(p.xp,"fishing"),p.talents,newDiscovery,false,encounter.encounter?.successes>1));
  if(encounter.kind==="escaped"&&!encounter.abandoned&&encounter.attempts>0)earned(s,"fishing",1+(encounter.successes>0?2*fishingTalentRank(p.talents,"records"):0));
  if(encounter.kind==="fish"){
   const fish=encounter.item,key="io-"+fish.id,log=s.fishLog[key]??={name:fish.name,count:0,largest:0,environments:[]};log.count++;log.largest=Math.max(log.largest,encounter.weight);if(!log.environments.includes(table.name))log.environments.push(table.name);
   discover(s,"fishing",key,{name:fish.name});earned(s,"fishing",Math.max(1,Math.round(fishingXP(encounter.level,rankOf(p.xp,"fishing"),p.talents,newDiscovery,encounter.disposition==="release",encounter.encounter.successes>1)*encounter.multiplier)));
   if(encounter.disposition==="keep"){const data=caughtItem(encounter);tx.add(data,1);rewards.push(rewardRow(key,{name:fish.name,rarity:itemRarity(data)},1,data.img));}
   else message+=" · Released";
   if(encounter.encounter.successes>1&&encounter.disposition==="keep"&&Math.random()<.003){const crystals=await ioFishingCrystals();if(crystals.length){const eligible=crystals.filter(x=>!s.claims["fishing-crystal:"+x.flags[ID].consumable.key]);const crystal=eligible[Math.floor(Math.random()*eligible.length)];if(crystal){s.claims["fishing-crystal:"+crystal.flags[ID].consumable.key]=true;tx.add(crystal,1);rewards.push(rewardRow(crystal.flags[ID].consumable.key,{name:crystal.name,rarity:itemRarity(crystal)},1,crystal.img));message+=" · Ascension Crystal discovered!";}}}
  }
  if(encounter.kind==="fish"||encounter.kind==="junk")message+=await caughtBaitReward(tx,baitInfo,rewards);
  return {success:rewards.length>0,rewards,message,fishing:{kind:encounter.kind,caught:!!encounter.caught,newDiscovery,unknown,name:unknown?"Unknown Fish":encounter.item?.name??"Fishing",img:encounter.item&&(!unknown||knowledge?.seen)?fishArtwork(encounter.item):null,weight:encounter.kind==="fish"||encounter.caught?encounter.weight??null:null,level:encounter.kind==="fish"||encounter.caught?encounter.level??null:null,lunker:(encounter.kind==="fish"||encounter.caught)&&encounter.encounter?.successes>1,dc:knowledge?.dcKnown?encounter.encounter?.dc??null:null,outcome:encounter.kind==="fish"?"Catch secured":encounter.kind==="escaped"?"Fish escaped":encounter.kind==="junk"?"Junk recovered":encounter.kind==="manual"?(encounter.specialResolved?"GM resolved":"GM resolution required"):"No bite",checks:encounter.checks??[]}};
 },{fishing:true});
 // Spawn only after the catch and bait transaction commits. A placement error
 // must not roll back a successful catch or allow the resource to be claimed twice.
 if(catchSpot?.leviathan&&encounter.combatActorUuid&&encounter.rewardItem){
  keepCombatPause=true;
  try{const token=await spawnCombatCatch(scene,catchSpot,encounter,requestId);result.fishing.outcome="Combat catch!";result.message=token.name+" emerged from the water. Defeat it and search its remains to claim the enhanced catch.";}
  catch(e){console.warn(ID,"Combat catch spawn failed",e);result.message=encounter.item.name+" — combat catch placement failed. GM resolution required.";ui.notifications.warn("Combat catch: "+e.message+" — award the fish manually if needed.");}
 }
 try{for(const {roll,label} of encounter.rolls){const conceal=encounter.kind==="escaped"&&!encounter.previouslyKnown&&label==="Fishing Table";await postFishingRoll(a,roll,label,conceal?{whisper:game.users.filter(u=>u.isGM).map(u=>u.id)}:{});}await announcement(a,"Fishing",result.message);if(encounter.kind==="manual"){await ChatMessage.create({speaker:ChatMessage.getSpeaker({actor:a}),whisper:game.users.filter(u=>u.isGM).map(u=>u.id),content:"<p>"+esc(encounter.message)+"</p>"+(encounter.source?"<p>"+esc("@UUID["+encounter.source+"]")+"</p>":"")+(encounter.special?"<p>"+esc(encounter.special)+"</p>":"")});}}catch(e){console.warn(ID,"Fishing chat failed",e);}
 return result;
 }finally{finishCatchPause?.(keepCombatPause);}
}

 // The final reward and shared receipt are committed before visual retirement.
 // Only the active GM deletes the resource document; clients only animate it.
 const retiringNodes=new Set(),retirementQueues=new Map();
 async function retireResource(scene,spot,record){
  if(resourcePending(record)||record.used<Number(spot.uses??1)||activeGM()?.id!==game.user.id)return;
  const key=scene.id+":"+spot.id;if(retiringNodes.has(key))return;retiringNodes.add(key);
  try{
   if(spot.tileId)await new Promise(resolve=>setTimeout(resolve,950));
   const prior=retirementQueues.get(scene.id)??Promise.resolve();
   const task=prior.catch(()=>{}).then(async()=>{
    if(activeGM()?.id!==game.user.id)return;
    const current=spots(scene,true).find(n=>n.id===spot.id&&n.profession===spot.profession);
    if(!current)return;
    const saved=resourceRecord(scene,current,day());
    if(resourcePending(saved)||saved.used<Number(current.uses??1))return;
    if(current.leviathan){
     const tile=scene.tiles.get(current.tileId);
     if(!tile)throw Error("Leviathan Pool tile missing.");
     if(!tile.getFlag(ID,"leviathanBossSpawned")){
      const key=bossSpawnKey(scene.id,current.id)+(saved.cycle?"-"+saved.cycle:"");
      const boss=await spawnCombatCatch(scene,current,{combatActorUuid:current.bossUuid,boss:true},key);
      await tile.setFlag(ID,"leviathanBossSpawned",boss.id);
      try{await ChatMessage.create({content:'<p><strong>Leviathan Pool exhausted!</strong> '+esc(boss.name)+' emerges from the depths.</p>'});}catch(e){console.warn(ID,"Leviathan Pool announcement",e);}
     }
    }
    if(Number(current.respawnMinutes)>0){
     if(!saved.respawnAt){await writeResourceRecord(scene,current,saved);return;}
     if(saved.respawnAt>Date.now())return;
     if(current.leviathan){const tile=scene.tiles.get(current.tileId);if(tile?.getFlag(ID,"leviathanBossSpawned"))await tile.unsetFlag(ID,"leviathanBossSpawned");}
     await writeResourceRecord(scene,current,{...saved,used:0,respawnAt:0,cycle:saved.cycle+1});return;
    }
    if(current.tileId){const tile=scene.tiles.get(current.tileId);if(tile)await tile.delete();}
    else{const raw=scene.getFlag(ID,SPOTS)??[];await scene.setFlag(ID,SPOTS,raw.filter(n=>n.id!==current.id));}
   });
   retirementQueues.set(scene.id,task);
   try{await task;}finally{if(retirementQueues.get(scene.id)===task)retirementQueues.delete(scene.id);}
  }catch(e){console.warn(ID,"Exhausted node could not be deleted; it remains exhausted",spot.name,e);if(spot.leviathan)ui.notifications.warn("Leviathan Pool: "+e.message+" — exhausted node retained for GM recovery.");}
  finally{retiringNodes.delete(key);}
 }

export async function prepareFish(item){
 const a=item?.actor;ensure(a);
 const initial=fishPreparation(item);
 if(!item.isOwner||!initial||Number(item.system.quantity??0)<1)throw Error("An owned whole fish is required.");
 const accepted=await foundry.applications.api.DialogV2.confirm({classes:["ts-holographic-dialog"],window:{title:"Prepare Fish"},position:{width:420},content:'<section class="ts-fishing-panel"><header><img src="'+esc(item.img)+'" alt=""><div><strong>'+esc(item.name)+'</strong><small>Prepare one whole fish</small></div></header><div class="ts-fish-stat"><span>Weight</span><b>'+esc(initial.weight)+' lb</b></div><div class="ts-fish-stat"><span>Survival DC</span><b>'+initial.dc+'</b></div><p>Recover meat and Gizzard Bait. Gizzards grant +1 to fishing checks. Higher-rarity fish yield more gizzards; a failed preparation check reduces meat only. The whole fish is consumed.</p></section>',rejectClose:false});
 if(!accepted)return false;
 let roll;
 const result=await atomic(a,async tx=>{
  const source=tx.items.find(i=>i._id===item.id),details=fishPreparation(source);
  if(!details||Number(source.system.quantity??0)<1)throw Error("The fish is no longer available.");
  const mod=Number(a.system.abilities?.wis?.mod??0)+Math.floor(Number(a.system.skills?.sur?.value??0)*Number(a.system.attributes?.prof??0));
  roll=await evaluateFishingRoll("1d20 + @mod",{mod});
  const success=roll.total>=details.dc,rewards=fishPreparationRewards(source,details,success);
  tx.take(source,1);
  for(const m of rewards)grantMaterial(tx,m.id,m.quantity,m.definition);
  return {success,name:source.name,rewards:rewards.map(m=>rewardRow(m.id,m.definition,m.quantity,materialIcon(m.id,m.definition)))};
 });
 try{await postFishingRoll(a,roll,"Prepare "+result.name);}catch(e){console.warn(ID,"Fish preparation roll message",e);}
 try{showGatheringRewards("fishing",result.rewards,{anchor:gatheringRewardAnchor(a),note:result.success?"Fish prepared":"Reduced meat yield"});}catch(e){console.warn(ID,"Fish preparation display",e);}
 return result;
}

async function resetFishingState(a){gm();if(activeGM()?.id!==game.user.id)throw Error("Use the active GM to reset fishing.");if(!await foundry.applications.api.DialogV2.confirm({window:{title:"Reset Fishing State"},content:"<p>Cancel pending fishing for "+esc(a.name)+" and release abandoned reservations? Committed catches are retained.</p>"}))return;
 for(const [ticket,p] of fishingDecisions)if(activeFishingRequests.get(p.requestId)===a.uuid){clearTimeout(p.timer);fishingDecisions.delete(ticket);p.resolve("abandon");}
 const msg={type:"fishingReset",user:game.user.id,actor:a.uuid};await professionSocket(msg);game.socket.emit(CHANNEL,msg);
 if(activeFishingActors.has(a.uuid)||locks.has(a.uuid)){ui.notifications.warn("Fishing cancellation requested. Close any open GM catch prompt and retry Reset once the current transaction ends.");return;}
 let count=0;for(const scene of game.scenes)await serializeFishingRecord(scene.id,async()=>{for(const spot of spots(scene,true).filter(n=>n.profession==="fishing")){let record=resourceRecord(scene,spot,day()),changed=false;for(const p of fishingReservations(record))if(p.actor===a.uuid&&!activeFishingRequests.has(p.id)){const receipt=a.getFlag(ID,KEY)?.claims?.[receiptKey(scene,spot)];record=settleFishingRecord(record,p.id,receipt?.id===p.id?receipt:null);changed=true;count++;}if(changed)await writeResourceRecord(scene,spot,record);}});ui.notifications.info("Fishing reset: "+count+" abandoned reservations reconciled.");}

// Check only scenes containing due real-time records. The active GM is the sole writer.
let respawnScanRunning=false;
async function processResourceRespawns(){
 if(respawnScanRunning||activeGM()?.id!==game.user.id)return;
 respawnScanRunning=true;try{const now=Date.now();for(const scene of game.scenes){const records=scene.getFlag(ID,"resourceUses")??{};if(!Object.values(records).some(r=>r?.respawnAt>0&&r.respawnAt<=now))continue;for(const spot of spots(scene,true)){const record=resourceRecord(scene,spot,day());if(record.respawnAt>0&&record.respawnAt<=now&&!sharedNodeLocks.has(scene.id+":"+spot.id))await retireResource(scene,spot,record);}}}finally{respawnScanRunning=false;}
}
Hooks.once("ready",()=>{setInterval(()=>{if(activeGM()?.id===game.user.id)processResourceRespawns().catch(e=>console.warn(ID,"Resource respawn",e));},5000);});
