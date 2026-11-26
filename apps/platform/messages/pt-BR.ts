import KioskStation from "@offer-hub/kiosk-station/messages/pt-BR/KioskStation.json";
import Account from "./pt-BR/Account.json";
import Companies from "./pt-BR/Companies.json";
import Contacts from "./pt-BR/Contacts.json";
import Dashboard from "./pt-BR/Dashboard.json";
import Kiosks from "./pt-BR/Kiosks.json";
import Members from "./pt-BR/Members.json";
import MessageCampaigns from "./pt-BR/MessageCampaigns.json";
import Promotions from "./pt-BR/Promotions.json";
import Settings from "./pt-BR/Settings.json";
import Stores from "./pt-BR/Stores.json";
import base from "./pt-BR.json";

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
