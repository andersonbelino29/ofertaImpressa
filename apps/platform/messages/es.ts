import Account from "./es/Account.json";
import Companies from "./es/Companies.json";
import Contacts from "./es/Contacts.json";
import Dashboard from "./es/Dashboard.json";
import KioskStation from "@offer-hub/kiosk-station/messages/es/KioskStation.json";
import Kiosks from "./es/Kiosks.json";
import Members from "./es/Members.json";
import MessageCampaigns from "./es/MessageCampaigns.json";
import Promotions from "./es/Promotions.json";
import Settings from "./es/Settings.json";
import Stores from "./es/Stores.json";
import base from "./es.json";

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
