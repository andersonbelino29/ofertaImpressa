import KioskStation from "@offer-hub/kiosk-station/messages/en/KioskStation.json";
import Account from "./en/Account.json";
import Companies from "./en/Companies.json";
import Contacts from "./en/Contacts.json";
import Dashboard from "./en/Dashboard.json";
import Kiosks from "./en/Kiosks.json";
import Members from "./en/Members.json";
import MessageCampaigns from "./en/MessageCampaigns.json";
import Promotions from "./en/Promotions.json";
import Settings from "./en/Settings.json";
import Stores from "./en/Stores.json";
import base from "./en.json";

/** Shared namespaces in the JSON next to this file, one file per area in the folder. */
export default {
	...base,
	...Dashboard,
	...Promotions,
	...Kiosks,
	...KioskStation,
	...Contacts,
	...MessageCampaigns,
	...Stores,
	...Companies,
	...Settings,
	...Account,
	...Members,
};
