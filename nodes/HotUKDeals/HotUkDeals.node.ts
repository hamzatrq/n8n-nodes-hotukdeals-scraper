import type {
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionType } from 'n8n-workflow';

export class HotUKDeals implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'HotUKDeals Scraper',
		name: 'hotUkDeals',
		icon: 'file:hotukdeals.svg',
		group: ['transform'],
		version: 1,
		description: 'Scrape deals from HotUKDeals website',
		defaults: {
			name: 'HotUKDeals Scraper',
		},
		inputs: [NodeConnectionType.Main],
		outputs: [NodeConnectionType.Main],
		properties: [
			{
				displayName: 'Start Page',
				name: 'startPage',
				type: 'number',
				default: 0,
				description: 'The first page to scrape (0-based)',
				required: true,
				typeOptions: {
					minValue: 0,
				},
			},
			{
				displayName: 'End Page',
				name: 'endPage',
				type: 'number',
				default: 1,
				description: 'The last page to scrape (inclusive)',
				required: true,
				typeOptions: {
					minValue: 0,
				},
			},
			{
				displayName: 'Delay Between Requests (Ms)',
				name: 'delay',
				type: 'number',
				default: 1000,
				description: 'Delay between page requests in milliseconds to avoid rate limiting',
				required: true,
				typeOptions: {
					minValue: 0,
				},
			},
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Scrape Deals',
						value: 'scrape',
						description: 'Scrape deals from HotUKDeals',
						action: 'Scrape deals from hot uk deals',
						routing: {
							request: {
								method: 'GET',
								url: 'https://www.hotukdeals.com/',
								qs: {
									page: '={{$parameter.startPage}}',
									ajax: 'true',
									layout: 'horizontal'
								},
								headers: {
									'Content-Type': 'application/json',
									'Accept': 'application/json',
									'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
								},
								timeout: 30000
							},
							output: {
								postReceive: [
									async function (items: any[], response: any) {
										// Process the response and extract deals
										const deals: any[] = [];

										if (response.body && response.body.data && response.body.data.content) {
											// Parse the HTML content and extract deals
											const cheerio = require('cheerio');
											const $ = cheerio.load(response.body.data.content);

											$('article.thread').each((index: number, element: any) => {
												const $element = $(element);

												// Extract basic info from HTML
												const title = $element.find('.thread-title a').text().trim();
												const link = $element.find('.thread-title a').attr('href') || '';
												const description = $element.find('.userHtml-content').text().trim();

												// Extract Vue.js data for price and image
												let price, imageUrl;
												try {
													const normalizerElement = $element.find('[data-vue3]').filter((i: number, el: any) => {
														const vueData = $(el).attr('data-vue3');
														return Boolean(vueData && vueData.includes('ThreadMainListItemNormalizer'));
													}).first();

													if (normalizerElement.length > 0) {
														const vueDataAttr = normalizerElement.attr('data-vue3');
														if (vueDataAttr) {
															const vueData = JSON.parse(vueDataAttr);
															if (vueData.props && vueData.props.thread) {
																const thread = vueData.props.thread;

																// Extract price
																if (thread.price !== null && thread.price !== undefined) {
																	price = `£${thread.price}`;
																}

																// Extract image URL
																if (thread.mainImage && thread.mainImage.uid) {
																	const baseUrl = 'https://images.hotukdeals.com';
																	imageUrl = `${baseUrl}/${thread.mainImage.path}/${thread.mainImage.uid}`;
																}
															}
														}
													}
												} catch (error) {
													// Ignore Vue.js parsing errors
												}

												const deal = {
													title,
													link,
													description,
													price,
													imageUrl
												};

												// Only include deals with a title
												if (deal.title) {
													deals.push(deal);
												}
											});
										}

										// Return the processed deals
										return deals.map(deal => ({ json: deal }));
									}
								],
							},
						},
					},
				],
				default: 'scrape',
			},
		],
	};
}
