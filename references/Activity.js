"use strict";
/**
 * @type {string[][]}
 * @deprecated
 */
var ActivityDictionary = [];
var ActivityOrgasmGameButtonX = 0;
var ActivityOrgasmGameButtonY = 0;
var ActivityOrgasmGameProgress = 0;
var ActivityOrgasmGameDifficulty = 0;
var ActivityOrgasmGameResistCount = 0;
var ActivityOrgasmGameTimer = 0;
var ActivityOrgasmResistLabel = "";
var ActivityOrgasmRuined = false; // If set to true, the orgasm will be ruined right before it happens

/**
 * @type { (() => void) | undefined }
 * @deprecated
 */
let ActivityTranslateResolve = undefined;

let ActivityDebug = false;

var TimerLastArousalProgress = 0;
var TimerLastArousalProgressCount = 0;
var TimerLastArousalDecay = 0;

/**
 * Debug logging function for activities
 * @param {any[]} args
 */
function ActivityLog(...args) {
	if (ActivityDebug) {
		console.log(...args);
	}
}

/**
 * Checks if the current room allows for activities. (They can only be done in certain rooms)
 * @returns {boolean} - Whether or not activities can be done
 */
function ActivityAllowed() {
	return (ServerPlayerIsInChatRoom() && !(ChatRoomData && ChatRoomData.BlockCategory && ChatRoomData.BlockCategory.includes("Arousal")))
		|| (((CurrentScreen == "Private") || (CurrentScreen == "PrivateBed")) && LogQuery("RentRoom", "PrivateRoom")); }

/**
 * Loads the activity dictionary that will be used throughout the game to output messages. Loads from cache first if possible.
 * @returns {TextCache} - The activity dictionary
 */
function ActivityDictionaryLoad() {
	return TextPrefetchFile(ScreenFileGetPath("ActivityDictionary.csv", "Character", "Preference"));
}

/**
 * Translates the activity dictionary.
 * @param {string} CachePath - Path to the language cache.
 * @deprecated
 */
function ActivityTranslate(CachePath) {
}

/**
 * Searches in the dictionary for a specific keyword's text
 * @param {string} KeyWord - Tag of the activity description to search for
 * @returns {string} - Description associated to the given keyword
 */
function ActivityDictionaryText(KeyWord) {
	return TextGetInScope(ScreenFileGetPath("ActivityDictionary.csv", "Character", "Preference"), KeyWord);
}

/**
 * Resolve a group name to the correct group for activities
 * @param {IAssetFamily} family - The asset family for the named group
 * @param {AssetGroupItemName} groupname - The name of the group to resolve
 * @returns {AssetItemGroup | null} - The resolved group
 */
function ActivityGetGroupOrMirror(family, groupname) {
	const group = AssetGroupGet(family, groupname);
	if (group && group.MirrorActivitiesFrom != null) {
		const mirror = AssetGroupGet(family, group.MirrorActivitiesFrom);
		if (mirror) {
			return mirror;
		}
	}
	return group;
}

/**
 * Gets all groups that mirror or are mirrored by the given group name for activities. The returned array includes the
 * named group.
 * @param {IAssetFamily} family - The asset family for the named group
 * @param {AssetGroupName} groupName - The name of the group to resolve
 * @returns {AssetGroup[]} - The group and all groups from the same family that mirror or are mirrored by it
 */
function ActivityGetAllMirrorGroups(family, groupName) {
	return AssetActivityMirrorGroups.get(groupName) || [];
}

/**
 * Check if any activities are possible for a character's given group.
 * @param {Character} C - The character on which the check is done
 * @param {AssetGroupItemName} GroupName - The group to check access on
 * @returns {boolean} Whether any activity is possible
 */
function ActivityPossibleOnGroup(C, GroupName) {
	const CharacterNotEnclosedOrSelfActivity = ((!C.IsEnclose() && !Player.IsEnclose()) || C.IsPlayer());
	if (!CharacterNotEnclosedOrSelfActivity || !ActivityAllowed() || !CharacterHasArousalEnabled(C))
		return false;
	const Group = ActivityGetGroupOrMirror(C.AssetFamily, GroupName);
	if (!Group) return false;
	const Zone = PreferenceGetArousalZone(C, Group.Name);
	return !!Zone && Zone.Factor > 0;
}

/**
 * Check whether a given activity can be performed on a group
 * @param {Character} char - The character being targeted
 * @param {Activity} act - The activity to consider
 * @param {AssetGroup} group - The group to check
 * @returns {boolean} whether that activity's target is valid
 */
function ActivityHasValidTarget(char, act, group) {
	let activities = AssetActivitiesForGroup(char.AssetFamily, group.Name, (char.IsPlayer() ? "self" : "other"));
	return activities.some(a => a.Name === act.Name);
}

/**
 * Check that an activity is permitted by an actor's settings.
 * @param {Activity} A - The activity to consider
 * @param {Character|PlayerCharacter} C - The character to check with
 * @param {boolean} Other - Whether we look at doing to or being done on
 * @returns {boolean} whether the activity is permitted
 */
function ActivityCheckPermissions(A, C, Other) {
	if (C.ArousalSettings.Activity == null) return true;
	return (PreferenceGetActivityFactor(C, A.Name, !Other) != 0);
}

/**
 * Check that that a given prerequisite is met.
 * @param {ActivityPrerequisite} prereq - The prerequisite to consider
 * @param {Character|PlayerCharacter} acting - The character performing the activity
 * @param {Character|PlayerCharacter} acted - The character being acted on
 * @param {AssetGroup} group - The group being acted on
 * @returns {boolean} whether the given activity's prerequisite are satisfied
 */
function ActivityCheckPrerequisite(prereq, acting, acted, group) {
	switch (prereq) {
		case "UseMouth":
			return !acting.IsMouthBlocked() && acting.CanTalk();
		case "UseTongue":
			return !acting.IsMouthBlocked();
		case "TargetMouthBlocked":
			return acted.IsMouthBlocked();
		case "IsGagged":
			return acting.IsGagged();
		case "TargetKneeling":
			return acted.IsKneeling();
		case "UseHands":
			return acting.CanInteract() && !acting.Effect.includes("MergedFingers");
		case "UseArms":
			return acting.CanInteract() || (!InventoryGet(acting, "ItemArms") && !InventoryGroupIsBlocked(acting, "ItemArms"));
		case "UseFeet":
			return acting.CanWalk();
		case "CantUseArms":
			return !acting.CanInteract() && (!!InventoryGet(acting, "ItemArms") || InventoryGroupIsBlocked(acting, "ItemArms"));
		case "CantUseFeet":
			return !acting.CanWalk();
		case "TargetCanUseTongue":
			return !acted.IsMouthBlocked();
		case "TargetMouthOpen":
			if (group.Name === "ItemMouth")
				return !InventoryGet(acted, "ItemMouth") || acted.IsMouthOpen();
			break;
		case "VulvaEmpty":
			if (group.Name === "ItemVulva")
				return acted.HasVagina() && !acted.IsVulvaFull();
			break;
		case "AssEmpty":
			if (group.Name === "ItemButt")
				return !acted.IsPlugged();
			break;
		case "MoveHead":
			if (group.Name === "ItemHead")
				return !acted.IsFixedHead();
			break;
		case "ZoneAccessible":
		case "TargetZoneAccessible": {
			// FIXME: The original ZoneAccessible should have been prefixed with Target, which is why those are reversed
			// TargetZoneAccessible is only used for ReverseSuckItem, which is marked as reverse, adding in to the confusion
			const actor = prereq.startsWith("Target") ? acting : acted;
			return ActivityGetAllMirrorGroups(actor.AssetFamily, group.Name).some((g) => g.IsItem() ? !InventoryGroupIsBlocked(actor, g.Name, true) : true);
		}
		case "ZoneNaked":
		case "TargetZoneNaked": {
			// FIXME: Ditto
			const actor = prereq.startsWith("Target") ? acting : acted;
			if (group.Name === "ItemButt")
				return InventoryPrerequisiteMessage(actor, "AccessButt") === "" && !(actor.IsPlugged() || actor.IsButtChaste());
			else if (group.Name === "ItemVulva")
				return InventoryPrerequisiteMessage(actor, "AccessCrotch") === "" && InventoryPrerequisiteMessage(actor, "AccessVulva") === "" && !actor.IsVulvaChaste();
			else if (group.Name === "ItemVulvaPiercings")
				return InventoryPrerequisiteMessage(actor, "AccessCrotch") === "" && InventoryPrerequisiteMessage(actor, "AccessVulva") === "" && !actor.IsVulvaChaste();
			else if (group.Name === "ItemBreast" || group.Name === "ItemNipples")
				return InventoryPrerequisiteMessage(actor, "AccessBreast") === "" && !actor.IsBreastChaste();
			else if (group.Name === "ItemBoots")
				return InventoryPrerequisiteMessage(actor, "NakedFeet") === "";
			else if (group.Name === "ItemHands")
				return InventoryPrerequisiteMessage(actor, "NakedHands") === "";
			break;
		}
		case "CanUsePenis":
			if (!acting.HasPenis()) return true;
			return !acting.IsVulvaChaste() && InventoryPrerequisiteMessage(acting, "AccessVulva") === "";
		case "Sisters":
			return acting.GetPronouns() === "SheHer" && acted.GetPronouns() === "SheHer" && acting.IsSiblingOfCharacter(acted);
		case "Brothers":
			return acting.GetPronouns() === "HeHim" && acted.GetPronouns() === "HeHim" && acting.IsSiblingOfCharacter(acted);
		case "SiblingsWithDifferentGender": {
			const pronouns = [acting.GetPronouns(), acted.GetPronouns()];
			return pronouns.includes("SheHer") && pronouns.includes("HeHim") && acting.IsSiblingOfCharacter(acted);
		}
		case "SiblingsNeutral":
			// Whoever none of the gendered sibling activities fit
			return [acting, acted].some((C) => !["SheHer", "HeHim"].includes(C.GetPronouns())) && acting.IsSiblingOfCharacter(acted);
		case "Collared":
			return acted.WearingCollar();
		default:
			break;
	}
	return true;
}

/**
 * Check that an activity's prerequisites are met.
 * @param {Activity} activity - The activity to consider
 * @param {Character|PlayerCharacter} acting - The character performing the activity
 * @param {Character|PlayerCharacter} acted - The character being acted on
 * @param {AssetGroup} group - The group being acted on
 * @returns {boolean} whether the given activity's prerequisite are satisfied
 */
function ActivityCheckPrerequisites(activity, acting, acted, group) {
	if (!activity.Prerequisite)
		return true;

	return activity.Prerequisite.every((pre) => {
		const res = ActivityCheckPrerequisite(pre, acting, acted, group);
		if (!res) {
			ActivityLog(`${acting.Name} on ${acted.Name}, act: ${activity.Name}, g: ${group.Name}: Prereq ${pre} failed`);
		}
		return res;
	});
}

/**
 *
 * @param {Character} acting
 * @param {Character} acted
 * @param {ActivityNameItem} needsItem
 * @param {Activity} activity
 * @param {AssetGroup} targetGroup
 * @param {boolean} useTargetItems
 */
function ActivityGenerateItemActivitiesFromNeed(acting, acted, needsItem, activity, targetGroup, useTargetItems = false) {
	let items = CharacterItemsForActivity(useTargetItems ? acted : acting, needsItem);
	if ((useTargetItems ? acted : acting).HasEffect("Chaste")) {
		items = items.filter(item => item.Asset.Name !== "Penis");
	}

	return items.reduce((activities, item) => {
		const typeList = CommonIsObject(item.Property?.TypeRecord) ? PropertyTypeRecordToStrings(item.Property.TypeRecord) : [null];

		/** @type {ItemActivityRestriction | undefined} */
		let blocked = undefined;
		if (typeList.some((type) => InventoryIsAllowedLimited(acted, item, type))) {
			blocked = "limited";
		} else if (typeList.some((type) => InventoryBlockedOrLimited(acted, item, type))) {
			blocked = "blocked";
		} else if (InventoryGroupIsBlocked(useTargetItems ? acted : acting, /** @type {AssetGroupItemName} */(item.Asset.Group.Name))) {
			return activities;
		}

		// this doesnt allow penetrative handheld items from being used while acting is restrained
		if (item.Asset.Group.Name === "ItemHandheld" && !ActivityCheckPrerequisite("UseHands", acting, acted, targetGroup)) {
			return activities;
		}

		ActivityLog(`${acting.Name} on ${acted.Name}: act: ${activity.Name} needs item ${needsItem} satisfied by ${item.Asset.Name}`);
		activities.push({ Activity: activity, Item: item, Blocked: blocked, Group: targetGroup.MirrorActivitiesFrom ?? targetGroup.Name });
		return activities;
	}, /** @type {ItemActivity[]} */ ([]));
}

/**
 * Builds the allowed activities on a group given the character's settings.
 * @param {Character} character - The character for which to build the activity dialog options
 * @param {AssetGroupItemName} groupname - The group to check
 * @returns {ItemActivity[]} - The list of allowed activities
 */
function ActivityAllowedForGroup(character, groupname) {
	ActivityLog(`${Player.Name} on ${character.Name}: looking up allowed activities for group: ${groupname}`);

	// If we are not within interaction range, don't allow any activities
	if(InventoryIsBlockedByDistance(character)) return [];

	// Get the group and all possible activities
	let activities = AssetAllActivities(character.AssetFamily);
	let group = ActivityGetGroupOrMirror(character.AssetFamily, groupname);
	if (!activities || !group) return [];

	// Make sure the target player zone is allowed for an activity
	if (!ActivityPossibleOnGroup(character, groupname)) {
		ActivityLog(`${Player.Name} on ${character.Name}, group: ${groupname}: not possible`);
		return [];
	}

	const targetedItem = InventoryGet(character, groupname);

	let allowed = activities.reduce((allowedActivities, activity) => {
		// Validate that this activity can be done
		if (!ActivityHasValidTarget(character, activity, group)) {
			ActivityLog(`${Player.Name} on ${character.Name}, act: ${activity.Name}: Invalid target ${group.Name}`);
			return allowedActivities;
		}

		// Make sure all the prerequisites are met, unless chaste and the item is StrapOn because otherwise you can't penetrate with strap on
		if (!ActivityCheckPrerequisites(activity, Player, character, group)) {
			ActivityLog(`${Player.Name} on ${character.Name}, act: ${activity.Name}: Prereq fail`);
			return allowedActivities;
		}

		// Ensure this activity is permitted for both actors
		if (!ActivityCheckPermissions(activity, Player, true)
			|| !ActivityCheckPermissions(activity, character, false)) {
			ActivityLog(`${Player.Name} on ${character.Name}, act: ${activity.Name}: Perms`);
			return allowedActivities;
		}

		// All checks complete, this activity is allowed

		let targetNeedsItem = activity.Prerequisite.find(p => p.startsWith("TargetNeeds-"));
		let needsItem = activity.Prerequisite.find(p => p.startsWith("Needs-"));

		if (activity.Name === "ShockItem") {
			const remote = (targetedItem && InventoryItemHasEffect(targetedItem, "ReceiveShock")) ? Player.Appearance.find(a => InventoryItemHasEffect(a, "TriggerShock")) : undefined;
			if (remote) {
				ActivityLog(`${Player.Name} on ${character.Name}, act: ${activity.Name}: can trigger shock, adding in`);
				return allowedActivities.concat({ Activity: activity, Item: remote, Group: group.Name });
			} else {
				return allowedActivities;
			}
		} else {
			if (needsItem) {
				const needsItemActivity = /** @type {ActivityNameItem} */(needsItem.substring(6));
				ActivityLog(`${Player.Name} on ${character.Name}: needs item ${needsItem}`);
				return [...allowedActivities, ...ActivityGenerateItemActivitiesFromNeed(Player, character, needsItemActivity, activity, group)];
			}
			if (targetNeedsItem) {
				const targetNeedsItemActivity = /** @type {ActivityNameItem} */(targetNeedsItem.substring(12));
				return [...allowedActivities, ...ActivityGenerateItemActivitiesFromNeed(Player, character, targetNeedsItemActivity, activity, group, true)];
			}
		}

		ActivityLog(`${Player.Name} on ${character.Name}, act: ${activity.Name}: not handled by item stuff, adding in`);
		return allowedActivities.concat({ Activity: activity, Group: group.Name });
	}, /** @type {ItemActivity[]} */ ([]));

	ActivityLog(`${Player.Name} on ${character.Name}: allowed activities for group ${groupname} lookup complete`, allowed);

	// Sort allowed activities by their group declaration order
	return allowed.sort((a, b) => Math.sign(ActivityFemale3DCGOrdering.indexOf(a.Activity.Name) - ActivityFemale3DCGOrdering.indexOf(b.Activity.Name)));
}

/**
 * Returns TRUE if an activity can be done
 * @param {Character} C - The character to evaluate
 * @param {ActivityName} Activity - The name of the activity
 * @param {AssetGroupItemName} Group - The name of the group
 * @returns {boolean} - TRUE if the activity can be done
 */
function ActivityCanBeDone(C, Activity, Group) {
	return ActivityAllowedForGroup(C, Group).some(a => a.Activity.Name === Activity);
}

/**
 * Type guard for ItemActivity
 * @param {unknown} data
 * @returns {data is ItemActivity}
 */
function ActivityIsItemActivity(data) {
	const obj = /** @type {ItemActivity} */ (data);
	return (
		CommonIsObject(obj)
		&& "Activity" in obj
		&& CommonIsObject(obj.Activity)
		&& "Group" in obj
		&& typeof obj.Group === "string"
	);
}

/**
 * Applies the effect of an activity
 *
 * @param {Character} source - The character performing the activity
 * @param {Character} target - The character on which the activity is performed
 * @param {Activity|ItemActivity|ActivityName|number} activityOrAmount - The activity performed, or a flat amount of arousal to add
 * @param {AssetGroupItemName} group - The group where the activity is performed
 * @param {number} [count] - If the activity is done repeatedly, this defines the number of times the activity is done.
 * @param {Asset | null} [asset] - The asset used to perform the activity
 * @returns {void} - Nothing
 */
function ActivityEffect(source, target, activityOrAmount, group, count, asset) {
	// Calculate the arousal factor for the given activity, or use the passed value
	let factor = 0;

	// Converts activityOrAmount into the item activity we need
	/** @type {ItemActivity | undefined} */
	let itemActivity;
	if (typeof activityOrAmount === "number") {
		factor = activityOrAmount;
	} else if (typeof activityOrAmount === "string" || typeof activityOrAmount === "object") {
		if (ActivityIsItemActivity(activityOrAmount)) {
			itemActivity = activityOrAmount;
		} else {
			const act = (typeof activityOrAmount === "string") ? AssetGetActivity(target.AssetFamily, activityOrAmount) : activityOrAmount;
			if (!act) return;
			itemActivity = { Activity: act, Group: group };
		}

		// Check how much the character likes the activity, from -10 to +10
		factor = (PreferenceGetActivityFactor(target, itemActivity.Activity.Name, target.IsPlayer()) * 5) - 10;
	} else {
		return;
	}

	count = CommonClamp(count ?? 1, 1, Infinity);

	// The zone used also adds from -10 to +10
	factor = factor + (PreferenceGetZoneFactor(target, group) * 5) - 10;

	if (itemActivity) {
		// Random 0 to 7 bonus
		factor = factor + Math.floor((Math.random() * 8));

		// Another random 0 to 7 bonus if the target is the player's lover
		if ((target.ID != source.ID) && (!target.IsPlayer() && target.IsLoverOfPlayer() || target.IsPlayer() && source.IsLoverOfPlayer()))
			factor = factor + Math.floor((Math.random() * 8));
	}

	// Adds a fetish factor based on the character preferences
	factor = factor + ActivityFetishFactor(target) * 2;

	// If the action is done repeatedly, we apply a multiplication factor based on the count
	factor = factor + Math.round(factor * (count - 1) / 3);

	if (itemActivity) {
		// Grab the relevant expression from either the asset or the activity
		const activity = itemActivity.Activity;
		const expression = asset?.ActivityExpression?.[activity.Name] ?? activity.ActivityExpression;
		if (Array.isArray(expression))
			InventoryExpressionTriggerApply(target, expression);

		ActivitySetArousalTimer(target, activity, group, factor, asset);
		if (target.IsPlayer() && itemActivity) {
			ActivityRunLogic(source, target, group, itemActivity);
		}
	} else {
		ActivitySetArousalTimer(target, null, group, factor, asset);
	}
}

/**
 * Syncs the player arousal with everyone in chatroom
 * @param {Character} C - The character for which to sync the arousal data
 * @returns {void} - Nothing
 */
function ActivityChatRoomArousalSync(C) {
	if (!C.IsPlayer() || !ServerPlayerIsInChatRoom()) return;
	ServerSend("ChatRoomCharacterArousalUpdate", { OrgasmTimer: C.ArousalSettings.OrgasmTimer, Progress: C.ArousalSettings.Progress, ProgressTimer: C.ArousalSettings.ProgressTimer, OrgasmCount: C.ArousalSettings.OrgasmCount });
}

/**
 * Sets the character arousal level. Clamps the new value to 0-100.
 * @param {Character} C - The character for which to set the arousal progress of
 * @param {number} Progress - Progress to set for the character (Ranges from 0 to 100)
 * @returns {void} - Nothing
 */
function ActivitySetArousal(C, Progress) {
	// Meter clicks can land outside 0-100
	Progress = CommonIsFinite(Progress) ? CommonClamp(Math.round(Progress), 0, 100) : 0;
	if (Progress == 0) C.ArousalSettings.OrgasmTimer = 0;
	if (C.ArousalSettings.Progress != Progress) {
		C.ArousalSettings.Progress = Progress;
		C.ArousalSettings.ProgressTimer = 0;
		ActivityChatRoomArousalSync(C);
	}
}

/**
 * Sets an activity progress on a timer, activities are capped at MaxProgress
 * @param {Character} C - The character for which to set the timer for
 * @param {Activity | null} Activity - The activity for which the timer is for
 * @param {AssetGroupItemName} Zone - The target zone of the activity
 * @param {number} Progress - Progress to set
 * @param {Asset | null} [Asset] - The asset used to perform the activity
 * @returns {void} - Nothing
 */
function ActivitySetArousalTimer(C, Activity, Zone, Progress, Asset) {

	// If there's already a progress timer running, we add it's value but divide it by 2 to lessen the impact, the progress must be between -25 and 25
	Progress = Math.round((C.ArousalSettings.ProgressTimer / 2) + Progress);
	Progress = CommonClamp(Progress, -25, 25);

	// Make sure we do not allow orgasms if the activity (MaxProgress or MaxProgressSelf) or the zone (AllowOrgasm) doesn't allow it
	let Max = ((Activity == null || Activity.MaxProgress == null) || (Activity.MaxProgress > 100)) ? 100 : Activity.MaxProgress;
	if (Max > 95 && !PreferenceGetZoneOrgasm(C, Zone)) Max = 95;
	// For activities on other, it cannot go over 2/3
	if (Max > 67 && C.IsPlayer()) {
		if (["PenetrateSlow", "PenetrateFast"].includes(Activity?.Name ?? "") && Asset && Asset.Group.Name === "Pussy" && Asset.Name === "Penis") {
			// If it's a penis penetration, don't cap it. This makes the cap either 100 or 95, depending on the character orgasm setting
			Max = PreferenceGetZoneOrgasm(Player, "ItemVulva") ? 100 : 95;
		} else {
			Max = Activity?.MaxProgressSelf ?? 67;
		}
	}

	if (Progress > 0 && (C.ArousalSettings.Progress + Progress) > Max)
		Progress = (Max - C.ArousalSettings.Progress >= 0) ? Max - C.ArousalSettings.Progress : 0;

	// If we must apply a progress timer change, we publish it
	if (C.ArousalSettings.ProgressTimer !== Progress) {
		C.ArousalSettings.ProgressTimer = Progress;
		ActivityChatRoomArousalSync(C);
	}

}


/**
 * Draws the arousal progress bar at the given coordinates for every orgasm timer.
 * @param {number} X - Position on the X axis
 * @param {number} Y - Position on the Y axis
 * @returns {void} - Nothing
 */
function ActivityOrgasmProgressBar(X, Y) {
	let Pos = 0;
	if ((ActivityOrgasmGameTimer != null) && (ActivityOrgasmGameTimer > 0) && (CurrentTime < Player.ArousalSettings.OrgasmTimer))
		Pos = ((Player.ArousalSettings.OrgasmTimer - CurrentTime) / ActivityOrgasmGameTimer) * 100;
	Pos = CommonClamp(Pos, 0, 100);
	DrawProgressBar(X, Y, 900, 25, Pos);
}

/**
 * Ends the orgasm early if progress is close or progress is sufficient
 * @returns {void} - Nothing
 */
function ActivityOrgasmControl() {
	if (!CommonIsInteger(ActivityOrgasmGameTimer) || ActivityOrgasmGameTimer <= 0 || CurrentTime >= Player.ArousalSettings.OrgasmTimer) return;
	// Ruin the orgasm only when the bar is full or the timer is about to expire
	if (ActivityOrgasmGameProgress < ActivityOrgasmGameDifficulty - 1 && CurrentTime <= Player.ArousalSettings.OrgasmTimer - 500) return;
	if (ServerPlayerIsInChatRoom()) {
		if (CurrentTime > Player.ArousalSettings.OrgasmTimer - 500) {
			if (Player.ArousalSettings.OrgasmStage == 0) {
				ChatRoomMessage({ Content: "OrgasmFailPassive" + (Math.floor(Math.random() * 3)).toString(), Type: "Action", Sender: Player.MemberNumber });
			} else {
				const Dictionary = new DictionaryBuilder()
					.sourceCharacter(Player)
					.build();
				ServerSend("ChatRoomChat", { Content: "OrgasmFailTimeout" + (Math.floor(Math.random() * 3)).toString(), Type: "Activity", Dictionary: Dictionary });
				ActivityChatRoomArousalSync(Player);
			}
		} else {
			const Dictionary = new DictionaryBuilder()
				.sourceCharacter(Player)
				.build();
			ServerSend("ChatRoomChat", { Content: ("OrgasmFailResist" + (Math.floor(Math.random() * 3))).toString(), Type: "Activity", Dictionary: Dictionary });
			ActivityChatRoomArousalSync(Player);
		}
	}
	ActivityOrgasmGameResistCount++;
	ActivityOrgasmStop(Player, 65 + Math.ceil(Math.random()*20));
}


/**
 * Increases the player's willpower when resisting an orgasm.
 * @param {Character} C - The character currently resisting
 * @returns {void} - Nothing
 */
function ActivityOrgasmWillpowerProgress(C) {
	if (!C.IsPlayer() || ActivityOrgasmGameProgress <= 0) return;
	SkillProgress(Player, "Willpower", ActivityOrgasmGameProgress);
	ActivityOrgasmGameProgress = 0;
}

/**
 * Starts an orgasm for a given character, lasts between 5 to 15 seconds and can be displayed in a chatroom.
 * @param {Character} C - Character for which an orgasm is starting
 * @returns {void} - Nothing
 */
function ActivityOrgasmStart(C) {
	if (!C.IsPlayer() && !C.IsNpc()) return;
	if (C.IsPlayer() && !ActivityOrgasmRuined) ActivityOrgasmGameResistCount = 0;
	AsylumGGTSOrgasm(C);
	PrivateBedOrgasm(C);
	ActivityOrgasmWillpowerProgress(C);
	if (!ActivityOrgasmRuined) {
		C.ArousalSettings.OrgasmTimer = CurrentTime + (Math.random() * 10000) + 5000;
		C.ArousalSettings.OrgasmStage = 2;
		C.ArousalSettings.OrgasmCount++;
		ActivityOrgasmGameTimer = C.ArousalSettings.OrgasmTimer - CurrentTime;
		if (C.IsPlayer() && ServerPlayerIsInChatRoom()) {

			const Dictionary = new DictionaryBuilder()
				.sourceCharacter(Player)
				.build();
			ServerSend("ChatRoomChat", { Content: "Orgasm" + (Math.floor(Math.random() * 10)).toString(), Type: "Activity", Dictionary: Dictionary });
			ActivityChatRoomArousalSync(C);
		}
	} else {
		ActivityOrgasmStop(Player, 65 + Math.ceil(Math.random() * 20));
		if (C.IsPlayer() && ServerPlayerIsInChatRoom()) {
			let ChatModifier = C.ArousalSettings.OrgasmStage == 1 ? "Timeout" : "Surrender";
			const Dictionary = new DictionaryBuilder()
				.sourceCharacter(Player)
				.build();
			ServerSend("ChatRoomChat", { Content: ("OrgasmFail" + ChatModifier + (Math.floor(Math.random() * 3))).toString(), Type: "Activity", Dictionary: Dictionary });
			ActivityChatRoomArousalSync(C);
		}
	}
}

/**
 * Triggered when an orgasm needs to be stopped
 * @param {Character} C - Character for which to stop the orgasm
 * @param {number} Progress - Arousal level to set the character at once the orgasm ends
 * @returns {void} - Nothing
 */
function ActivityOrgasmStop(C, Progress) {
	if (!C.IsPlayer() && !C.IsNpc()) return;
	ActivityOrgasmWillpowerProgress(C);
	C.ArousalSettings.OrgasmTimer = 0;
	C.ArousalSettings.OrgasmStage = 0;
	ActivitySetArousal(C, Progress);
	ActivityTimerProgress(C, 0);
	ActivityChatRoomArousalSync(C);
}

/**
 * Generates an orgasm button and progresses in the orgasm mini-game. Handles the resets and success/failures
 * @param {number} Progress - Progress of the currently running mini-game
 * @returns {void} - Nothing
 */
function ActivityOrgasmGameGenerate(Progress) {

	// If we must reset the mini-game
	if (Progress == 0) {
		Player.ArousalSettings.OrgasmStage = 1;
		Player.ArousalSettings.OrgasmTimer = CurrentTime + 5000 + (SkillGetLevel(Player, "Willpower") * 1000);
		ActivityOrgasmGameTimer = Player.ArousalSettings.OrgasmTimer - CurrentTime;
		ActivityOrgasmGameDifficulty = (6 + (ActivityOrgasmGameResistCount * 2)) * (CommonIsMobile ? 1.5 : 1);
		ActivityOrgasmGameDifficulty = ActivityOrgasmGameDifficulty + InventoryCraftCount(Player, "Arousing", true) * (CommonIsMobile ? 3 : 2);
		ActivityOrgasmGameDifficulty = ActivityOrgasmGameDifficulty - InventoryCraftCount(Player, "Dull", true) * (CommonIsMobile ? 3 : 2);
	}

	// Runs the game or finish it if the threshold is reached, it can trigger a chatroom message for everyone to see
	if (Progress >= ActivityOrgasmGameDifficulty) {
		if (ServerPlayerIsInChatRoom()) {
			const Dictionary = new DictionaryBuilder()
				.sourceCharacter(Player)
				.build();
			ServerSend("ChatRoomChat", { Content: "OrgasmResist" + (Math.floor(Math.random() * 10)).toString(), Type: "Activity", Dictionary: Dictionary });
			AsylumGGTSOrgasmResist();
		}
		ActivityOrgasmGameResistCount++;
		ActivityOrgasmStop(Player, 70);
	} else {
		ActivityOrgasmResistLabel = TextGet("OrgasmResist") + " (" + (ActivityOrgasmGameDifficulty - Progress).toString() + ")";
		ActivityOrgasmGameProgress = Progress;
		ActivityOrgasmGameButtonX = 50 + Math.floor(Math.random() * 650);
		ActivityOrgasmGameButtonY = 50 + Math.floor(Math.random() * 836);
	}

}

/**
 * Triggers an orgasm for the player or an NPC which lasts from 5 to 15 seconds
 * @param {Character} C - Character for which an orgasm was triggered
 * @param {boolean} [Bypass] - If true, this will do a ruined orgasm rather than a real one
 * @returns {void} - Nothing
 */
function ActivityOrgasmPrepare(C, Bypass=false) {
	if (C.IsPlayer())
		ActivityOrgasmRuined = false;

	if (C.Effect.includes("DenialMode")) {
		C.ArousalSettings.Progress = 99;
		if (C.IsPlayer() && (Bypass || C.Effect.includes("RuinOrgasms"))) ActivityOrgasmRuined = true;
		else return;
	}

	if (C.IsEdged() || ((InventoryCraftCount(Player, "Edging")) > 0)) {
		C.ArousalSettings.Progress = 95;
		if (C.IsPlayer() && Bypass) ActivityOrgasmRuined = true;
		else return;
	}

	if (C.IsPlayer() && ActivityOrgasmRuined) {
		ActivityOrgasmGameGenerate(0); // Resets the game
	}

	if ((C.IsPlayer()) || C.IsNpc()) {

		// Starts the timer and exits from dialog if necessary
		C.ArousalSettings.OrgasmTimer = (C.IsPlayer()) ? CurrentTime + 5000 : CurrentTime + (Math.random() * 10000) + 5000;
		C.ArousalSettings.OrgasmStage = (C.IsPlayer()) ? 0 : 2;
		if (C.IsNpc()) PrivateBedOrgasm(C);
		if (C.IsPlayer()) ActivityOrgasmGameTimer = C.ArousalSettings.OrgasmTimer - CurrentTime;
		if ((CurrentCharacter != null) && ((C.IsPlayer()) || (CurrentCharacter.ID == C.ID))) DialogLeave();
		ActivityChatRoomArousalSync(C);

		// If an NPC orgasmed, it will raise her love based on the horny trait
		if (C.IsNpc())
			if ((C.Love == null) || (C.Love < 60) || (C.IsOwner()) || (C.IsOwnedByPlayer()) || C.IsLoverOfPlayer())
				NPCLoveChange(C, Math.floor((NPCTraitGet(C, "Horny") + 100) / 20) + 1);

	}
}

/**
 * Sets a character's facial expressions based on their arousal level if their settings allow it.
 * @param {Character} C - Character for which to set the facial expressions
 * @param {number} Progress - Current arousal progress
 * @returns {void} - Nothing
 */
function ActivityExpression(C, Progress) {
	// The face and the erection each have their own setting, unset means on
	const affectExpression = C.ArousalSettings.AffectExpression ?? true;
	const affectErection = C.ArousalSettings.AffectErection ?? true;
	if (!affectExpression && !affectErection) return;

	let refresh = false;

	/** @type {Partial<ExpressionNameMap>} */
	const expressions = {
		Blush: null,
		Eyebrows: null,
		Fluids: null,
		Eyes: null,
		Pussy: null,
	};

	// Floors the progress to the nearest 10 to pick the expression
	Progress = Math.floor(Progress / 10) * 10;

	// The blushes goes to red progressively
	if ((Progress == 10) || (Progress == 30) || (Progress == 50) || (Progress == 70)) expressions.Blush = "Low";
	if ((Progress == 60) || (Progress == 80) || (Progress == 90)) expressions.Blush = "Medium";
	if (Progress == 100) expressions.Blush = "High";

	// The eyebrows position changes
	if ((Progress == 20) || (Progress == 30)) expressions.Eyebrows = "Raised";
	if ((Progress == 50) || (Progress == 60)) expressions.Eyebrows = "Lowered";
	if ((Progress == 80) || (Progress == 90)) expressions.Eyebrows = "Soft";

	// Drool can activate at a few stages
	if ((Progress == 40) || (Progress == 70)) expressions.Fluids = "DroolLow";
	if (Progress == 100) expressions.Fluids = "DroolMedium";

	// Eyes can activate at a few stages
	if (Progress == 20) expressions.Eyes = "Dazed";
	if (Progress == 70) expressions.Eyes = "Horny";
	if (Progress == 90) expressions.Eyes = "Surprised";
	if (Progress == 100) expressions.Eyes = "Closed";

	// Penis gets hard at arousal 30+
	const pussy = InventoryGet(C, "Pussy");
	if (affectErection && pussy?.Asset.Name === "Penis") {
		const expression = Progress < 30 ? null : "Hard"; // Male and female genitals both use the `Pussy` group
		// Only when the expression menu would allow it, so arousal can't harden a caged penis or soften one a sound holds
		expressions.Pussy = CharacterIsExpressionDisallowed(C, pussy, expression) ? undefined : expression;
	}

	// Find the expression in the character appearance and alters it
	/** @type {Partial<Record<AssetGroupName, ExpressionName>>} */
	const expressionsSuperType = expressions;
	for (const item of C.Appearance) {
		const groupName = item.Asset.Group.Name === "Eyes2" ? "Eyes" : item.Asset.Group.Name;
		if (!(groupName === "Pussy" ? affectErection : affectExpression)) continue;
		const expression = expressionsSuperType[groupName];
		if (expression !== undefined && item.Property.Expression !== expression) {
			item.Property.Expression = expression;
			refresh = true;
		}
	}

	// Refreshes the character
	if (refresh) {
		CharacterRefresh(C, false);
	}
}

/**
 * With time, we increase or decrease the arousal. Validates the result to keep it within 0 to 100 and triggers an orgasm when it reaches 100
 * @param {Character} C - Character for which the timer is progressing
 * @param {number} Progress - Progress made (from -100 to 100)
 * @returns {void} - Nothing
 */
function ActivityTimerProgress(C, Progress) {

	// Changes the current arousal progress value
	C.ArousalSettings.Progress = C.ArousalSettings.Progress + Progress;
	// Decrease the vibratorlevel to 0 if not being aroused, while also updating the change time to reset the vibrator animation
	if (Progress < 0) {
		if (C.ArousalSettings.VibratorLevel != 0) {
			C.ArousalSettings.VibratorLevel = 0;
			C.ArousalSettings.ChangeTime = CommonTime();
		}
	}

	C.ArousalSettings.Progress = CommonClamp(C.ArousalSettings.Progress, 0, 100);

	// Update the recent change time, so that on other player's screens the character's arousal meter will vibrate again when vibes start
	if (C.ArousalSettings.Progress == 0) {
		C.ArousalSettings.ChangeTime = CommonTime();
	}

	// Out of orgasm mode, it can affect facial expressions at every 10 steps
	if (C.ArousalSettings.OrgasmTimer < CurrentTime)
		if ((C.ArousalSettings.Progress + ((Progress < 0) ? 1 : 0)) % 10 == 0)
			ActivityExpression(C, C.ArousalSettings.Progress);

	// Can trigger an orgasm
	if (C.ArousalSettings.Progress == 100) ActivityOrgasmPrepare(C);

}

/**
 * Set the current vibrator level for drawing purposes
 * @param {Character} C - Character for which the timer is progressing
 * @param {0 | 1 | 2 | 3 | 4} Level - Level from 0 to 4 (higher = more vibration)
 * @returns {void} - Nothing
 */
function ActivityVibratorLevel(C, Level) {
	if (Level != C.ArousalSettings.VibratorLevel) {
		C.ArousalSettings.VibratorLevel = Level;
		C.ArousalSettings.ChangeTime = CommonTime();
	}
}


/**
 * Calculates the progress one character does on another right away
 * @param {Character} Source - The character who performed the activity
 * @param {Character} Target - The character on which the activity was performed
 * @param {Activity} Activity - The activity performed
 * @param {AssetItemGroup} Group - The group on which the activity is performed
 * @param {Asset | null} [Asset] - The asset used to perform the activity
 * @returns {void} - Nothing
 */
function ActivityRunSelf(Source, Target, Activity, Group, Asset) {
	if (!Source.IsPlayer() || Target.IsPlayer()) return;
	if (!PreferenceArousalIsActive(Player, ["Hybrid", "Automatic"])) return;

	let Factor = (PreferenceGetActivityFactor(Player, Activity.Name, false) * 5) - 10; // Check how much the player likes the activity, from -10 to +10
	Factor = Factor + Math.floor((Math.random() * 8)); // Random 0 to 7 bonus
	if (Target.IsLoverOfPlayer()) Factor = Factor + Math.floor((Math.random() * 8)); // Another random 0 to 7 bonus if the target is the player's lover
	ActivitySetArousalTimer(Player, Activity, Group.Name, Factor, Asset);
}

/**
 * Build the chat tag needed for lookup in ActivityDictionary.csv
 * @param {Character} character
 * @param {AssetGroup} group
 * @param {Activity} activity
 * @param {boolean} isLabel
 */
function ActivityBuildChatTag(character, group, activity, isLabel = false) {
	/** @type {Partial<Record<AssetGroupName, string>>} */
	const groupMap = { "ItemVulva": "ItemPenis", "ItemVulvaPiercings": "ItemGlans" };
	const realGroup = character.HasPenis() && groupMap[group.Name] ? groupMap[group.Name] : group.Name;

	return `${isLabel ? "Label-" : ""}${(character.IsPlayer() ? "ChatSelf" : "ChatOther")}-${realGroup}-${activity.Name}`;
}

/**
 * Launches a sexual activity for a character and sends the chatroom message if applicable.
 * @param {Character} actor - Character which is performing the activity
 * @param {Character} acted - Character on which the activity was triggered
 * @param {AssetItemGroup} targetGroup - The group targetted by the activity
 * @param {ItemActivity} ItemActivity - The activity performed, with its optional item used
 * @param {boolean} sendMessage - Whether to send a message to the chat or not
 */
function ActivityRun(actor, acted, targetGroup, ItemActivity, sendMessage=true) {
	ActivityLog(`${actor.Name} on ${acted.Name}: triggering activity on group ${targetGroup.Name}`, ItemActivity);
	const Activity = ItemActivity.Activity;
	const UsedAsset = ItemActivity?.Item?.Asset;

	let group = ActivityGetGroupOrMirror(acted.AssetFamily, targetGroup.Name);
	if (!group) return;
	// If the player does the activity on herself or an NPC, we calculate the result right away
	if ((acted.ArousalSettings.Active == "Hybrid") || (acted.ArousalSettings.Active == "Automatic"))
		if (acted.IsPlayer() || acted.IsNpc())
			ActivityEffect(actor, acted, ItemActivity, group.Name, 0, UsedAsset);

	if (acted.IsPlayer()) {
		if (Activity.MakeSound) {
			PropertyAutoPunishHandled = new Set();
		}
	}
	if (actor.IsPlayer()) {
		PropertyPunishActivityCache.add(Activity.Name);
	}
	// If the player does the activity on someone else, we calculate the progress for the player right away
	ActivityRunSelf(actor, acted, Activity, group, UsedAsset);

	// The text result can be outputted in the chatroom or in the NPC dialog
	if (ServerPlayerIsInChatRoom() && sendMessage) {

		// Publishes the activity to the chatroom
		const dictionary = new DictionaryBuilder()
			.sourceCharacter(actor)
			.targetCharacter(acted)
			.focusGroup(group.Name);
		if (ItemActivity.Item) {
			dictionary.asset(ItemActivity.Item.Asset, "ActivityAsset", ItemActivity.Item.Craft && ItemActivity.Item.Craft.Name);
		}

		const Dictionary = dictionary.build();
		Dictionary.push({ ActivityName: Activity.Name });
		ServerSend("ChatRoomChat", { Content: ActivityBuildChatTag(acted, group, Activity), Type: "Activity", Dictionary });

		// If the activity is a stimulation trigger, run it if the target is the player
		if (acted.IsPlayer() && Activity.StimulationAction) {
			ChatRoomStimulationMessage(Activity.StimulationAction);
		}
	}
}

/**
 * Runs the logic for a given activity
 * @param {Character} actor - Character which is performing the activity
 * @param {Character} acted - Character on which the activity was triggered
 * @param {AssetGroupItemName | AssetGroupName} targetGroup - The group targetted by the activity
 * @param {ItemActivity} ItemActivity - The activity performed, with its optional item used
 */
function ActivityRunLogic(actor, acted, targetGroup, ItemActivity) {
	const activityItem = ItemActivity.Item;
	switch (ItemActivity.Activity.Name) {
		case "SpitOutGag":
			if (!activityItem) return;
			if (InventoryItemHasEffect(activityItem, "Lock", true) && !DialogCanUnlock(actor, activityItem)) return;
			if (activityItem.Asset?.Name === "PacifierClip") {
				ExtendedItemSetOptionByRecord(acted, activityItem, { typed: 1 }, {refresh: true, push: true});
				return;
			}
			InventoryRemove(acted, activityItem.Asset.Group.Name, true);
			ChatRoomCharacterItemUpdate(acted, activityItem.Asset.Group.Name);
			break;
	}

}

/**
 * Checks if a used asset should trigger an activity/arousal progress on the target character
 * @param {Character} Source - The character who used the item
 * @param {Character} Target - The character on which the item was used
 * @param {Asset} Asset - Asset used
 * @returns {void} - Nothing
 */
function ActivityArousalItem(Source, Target, Asset) {
	if (!Asset.Group.IsItem()) return;
	const AssetActivity = Asset.DynamicActivity(Source);
	if (!AssetActivity) return;

	const Activity = AssetGetActivity(Target.AssetFamily, AssetActivity);
	if (!Activity) return;
	if (Source.IsPlayer() && !Target.IsPlayer()) ActivityRunSelf(Source, Target, Activity, Asset.Group);
	if (PreferenceArousalAtLeast(Target, "Hybrid") && (Target.IsPlayer() || Target.IsNpc()))
		ActivityEffect(Source, Target, AssetActivity, Asset.Group.Name);
}

/**
 * Checks if the character is wearing an item tagged with the fetish type name and returns the love factor for it
 * @param {Character} C - The character to validate
 * @param {FetishName} Type - The fetish type name
 * @returns {number} - From -2 (hate it) to 2 (adore it) based on the player preferences
 */
function ActivityFetishItemFactor(C, Type) {
	const Factor = (PreferenceGetFetishFactor(C, Type) - 2);
	if (Factor === 0) {
		return Factor;
	}

	for (const item of C.Appearance) {
		const fetish = [
			...(InventoryGetItemProperty(item, "Fetish") ?? []),
			...(item.Asset.Fetish ?? []),
		];
		if (fetish.includes(Type)) {
			return Factor;
		}
	}
	return 0;
}

/**
 * Loops in all fetishes for a character and calculates the total fetish factor
 * @param {Character} C - The character to validate
 * @returns {number} - The negative/positive number will have negative/positive impact on arousal
 */
function ActivityFetishFactor(C) {
	let Factor = 0;
	if (typeof C.ArousalSettings.Fetish == "string")
		for (let F of FetishFemale3DCG)
			if (PreferenceGetFetishFactor(C, F.Name) != 2)
				Factor = Factor + F.GetFactor(C);
	return Factor;
}

/**
 * Highest intensity among vibrating items that still affect progress. -1 when none qualify.
 * @param {Character} C - The character to check
 * @returns {number} - The highest intensity factor, or -1
 */
function ActivityEggFactor(C) {
	let Factor = -1;
	for (const item of C.Appearance) {
		if (!InventoryItemHasEffect(item, "Egged", true)) continue;

		const intensity = item.Property?.Intensity;
		if (!CommonIsNonNegativeInteger(intensity)) continue;

		const zoneFactor = PreferenceGetZoneFactor(C, item.Asset.ArousalZone) - 2;
		if (zoneFactor < 0) continue;
		if (C.ArousalSettings.Progress >= 95 && !PreferenceGetZoneOrgasm(C, item.Asset.ArousalZone)) continue;

		Factor = Math.max(Factor, intensity + zoneFactor);
	}
	return Factor;
}

/**
 * True when an activity progress timer is running and should drive arousal instead of vibrations.
 * @param {number} progressTimer - The character's progress timer
 * @returns {boolean}
 */
function ActivityHasProgressTimer(progressTimer) {
	return progressTimer !== 0;
}

/**
 * Applies an egg intensity factor to the vibrator level and, on the matching tick, to arousal progress.
 * @param {Character} char - The character being stimulated
 * @param {number} factor - Combined egg, zone, and fetish factor
 * @returns {void} - Nothing
 */
function ActivityApplyEggFactor(char, factor) {
	const count = TimerLastArousalProgressCount;
	if (factor >= 4) {
		ActivityVibratorLevel(char, 4);
		if (count % 2 == 0) ActivityTimerProgress(char, 1);
	}
	if (factor == 3) {
		ActivityVibratorLevel(char, 3);
		if (count % 3 == 0) ActivityTimerProgress(char, 1);
	}
	if (factor == 2) {
		ActivityVibratorLevel(char, 2);
		if (char.ArousalSettings.Progress <= 95 && count % 4 == 0) ActivityTimerProgress(char, 1);
	}
	if (factor == 1) {
		ActivityVibratorLevel(char, 1);
		if (char.ArousalSettings.Progress <= 65 && count % 6 == 0) ActivityTimerProgress(char, 1);
	}
	if (factor == 0) {
		ActivityVibratorLevel(char, 1);
		if (char.ArousalSettings.Progress <= 35 && count % 8 == 0) ActivityTimerProgress(char, 1);
	}
	if (factor == -1) ActivityVibratorLevel(char, 0);
}

/**
 * Advances one character's orgasm, activity progress, or vibrating items for this second.
 * @param {Character} C - The character to update
 * @returns {void} - Nothing
 */
function ActivityProgressCharacter(C) {
	// If the character is having an orgasm and the timer ran out, move to the next orgasm stage
	const arousalSettings = C.ArousalSettings;
	if (arousalSettings.OrgasmTimer > 0) {
		if (arousalSettings.OrgasmTimer < CurrentTime) {
			if (arousalSettings.OrgasmStage <= 1) ActivityOrgasmStart(C);
			else ActivityOrgasmStop(C, 20);
		}
		return;
	}

	// Depending on the character settings, progress the arousal meter
	if (!PreferenceArousalAtLeast(C, "Hybrid")) {
		ActivityVibratorLevel(C, 0);
		return;
	}

	// Activity impacts the progress slowly over time. While an activity is running, vibrations are ignored
	if (ActivityHasProgressTimer(arousalSettings.ProgressTimer)) {
		if (arousalSettings.ProgressTimer < 0) {
			arousalSettings.ProgressTimer++;
			ActivityTimerProgress(C, -1);
			ActivityVibratorLevel(C, 0);
		} else {
			arousalSettings.ProgressTimer--;
			ActivityTimerProgress(C, 1);
			ActivityVibratorLevel(C, 4);
		}
		return;
	}

	if (!C.IsEgged()) return;

	let Factor = ActivityEggFactor(C);
	// Adds the fetish value to the factor
	if (Factor >= 0) {
		const Fetish = ActivityFetishFactor(C);
		if (Fetish > 0) Factor = Factor + Math.ceil(Fetish / 3);
		if (Fetish < 0) Factor = Factor + Math.floor(Fetish / 3);
	}

	// Kicks the arousal timer faster from personal arousal
	ActivityApplyEggFactor(C, Factor);
}

/**
 * Lowers arousal by 1 when nothing else is already driving it.
 * @param {Character} C - The character to update
 * @returns {void} - Nothing
 */
function ActivityDecayCharacter(C) {
	if (!PreferenceArousalAtLeast(C, "Hybrid")) return;
	if (C.ArousalSettings.Progress === 0 || C.ArousalSettings.ProgressTimer !== 0) return;

	// A vibrating item holds arousal, so decay only when none qualifies
	if (ActivityEggFactor(C) < 0) ActivityTimerProgress(C, -1);
}

/**
 * Arousal and activity timer tick. Called from the main timer loop.
 * @returns {void} - Nothing
 */
function ActivityTimerProcess() {
	// Arousal/Activity events only occur in allowed rooms
	if (!ActivityAllowed()) return;

	// Arousal can change every second, based on ProgressTimer
	if ((TimerLastArousalProgress + 1000 < CurrentTime) || (TimerLastArousalProgress - 1000 > CurrentTime)) {
		TimerLastArousalProgress = CurrentTime;
		TimerLastArousalProgressCount++;
		for (const char of Character)
			ActivityProgressCharacter(char);
	}

	// Arousal decays by 1 naturally every 12 seconds, unless there's already a natural progression from an activity
	if ((TimerLastArousalDecay + 12000 < CurrentTime) || (TimerLastArousalDecay - 12000 > CurrentTime)) {
		TimerLastArousalDecay = CurrentTime;
		for (const char of Character)
			ActivityDecayCharacter(char);
	}
}
